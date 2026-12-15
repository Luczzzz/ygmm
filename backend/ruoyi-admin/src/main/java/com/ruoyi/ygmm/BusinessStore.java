package com.ruoyi.ygmm;

import com.alibaba.fastjson2.*;
import com.ruoyi.common.core.domain.entity.SysUser;
import com.ruoyi.common.core.domain.entity.SysRole;
import com.ruoyi.common.utils.SecurityUtils;
import com.ruoyi.system.service.ISysUserService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import java.util.*;
import java.time.*;

/** MySQL-backed demo aggregate store. The transaction lock serializes state checks and writes. */
@Component
public class BusinessStore {
    final JdbcTemplate jdbc;
    final ISysUserService users;
    public BusinessStore(JdbcTemplate jdbc, ISysUserService users) { this.jdbc=jdbc;this.users=users; }
    public static class Failure extends RuntimeException {
        public final int status;
        Failure(int status,String message){super(message);this.status=status;}
    }
    static void check(boolean ok,int code,String message){if(!ok)throw new Failure(code,message);}
    static JSONObject obj(Object... pairs){JSONObject o=new JSONObject();for(int i=0;i<pairs.length;i+=2)o.put(pairs[i].toString(),pairs[i+1]);return o;}
    static String str(Map<?,?> o,String k){Object v=o.get(k);return v==null?"":v.toString();}
    static String required(Map<?,?> o,String k,int max){String s=str(o,k).trim();check(!s.isEmpty()&&s.length()<=max,400,k+" 为必填项或长度超限");return s;}
    static String now(){return Instant.now().toString();}
    static Instant time(Object v){try{return OffsetDateTime.parse(v.toString()).toInstant();}catch(Exception e){throw new Failure(400,"时间须为带时区的 ISO 日期时间");}}
    static String id(String prefix){return prefix+"-"+UUID.randomUUID().toString().replace("-","");}
    static final List<String> TOPICS=List.of("防性侵","防犯罪","防自杀","其他");
    static final Map<String,String> STATES=Map.of("pending_assignment","待分配","pending_sign","待签收","pending_feedback","待反馈","pending_review","待审核","returned","已退回","completed","已办结");
    static final Map<String,String> TYPES=Map.of("visit","日常走访","education","帮扶教育","screening","专项排摸","alert","预警处置");
    static final Map<String,String> ROLES=Map.of("system_admin","系统管理员","county_admin","县局业务管理员","station_lead","派出所负责人","officer","责任民警","screen","大屏展示账号");
    static String deptId(Long id){if(id==null)return "";return id==100?"county":id==101?"station_a":id==102?"station_b":Long.toString(id);}
    static String userId(long id){return switch((int)id){case 100->"admin";case 101->"county-user";case 102->"station-user";case 103->"officer-user";case 104->"screen-user";case 105->"officer-b-user";case 106->"officer-peer-user";default->Long.toString(id);};}
    public JSONObject account(SysUser user){
        String role="";
        if(user.getRoles()!=null)for(SysRole r:user.getRoles())if(ROLES.containsKey(r.getRoleKey())&&"0".equals(r.getStatus())){role=r.getRoleKey();break;}
        return obj("id",userId(user.getUserId()),"username",user.getUserName(),"name",user.getNickName(),"role",role,"role_name",ROLES.getOrDefault(role,"未授予业务角色"),"department_id",deptId(user.getDeptId()),"department",user.getDeptId()==null||user.getDept()==null?"":Objects.toString(user.getDept().getDeptName(),""),"active","0".equals(user.getStatus()));
    }
    public JSONObject actor(){SysUser user=users.selectUserById(SecurityUtils.getUserId());check(user!=null&&"0".equals(user.getStatus())&&"0".equals(user.getDelFlag()),401,"账号已停用");return account(user);}
    List<JSONObject> accounts(){return jdbc.queryForList("select user_id from sys_user where status='0' and del_flag='0'").stream().map(r->account(users.selectUserById(((Number)r.get("user_id")).longValue()))).toList();}
    List<JSONObject> departments(){return jdbc.queryForList("select dept_id,dept_name,parent_id from sys_dept where status='0' and del_flag='0'").stream().map(r->obj("id",deptId(((Number)r.get("dept_id")).longValue()),"name",r.get("dept_name"),"parent_id",deptId(((Number)r.get("parent_id")).longValue()))).toList();}
    String accountName(String id){return accounts().stream().filter(a->id.equals(a.getString("id"))).map(a->a.getString("name")).findFirst().orElse("");}
    String departmentName(String id){return departments().stream().filter(a->id.equals(a.getString("id"))).map(a->a.getString("name")).findFirst().orElse("");}
    boolean hasPermission(String permission){Long count=jdbc.queryForObject("select count(*) from sys_user_role ur join sys_role r on r.role_id=ur.role_id join sys_role_menu rm on rm.role_id=r.role_id join sys_menu m on m.menu_id=rm.menu_id where ur.user_id=? and r.status='0' and r.del_flag='0' and m.status='0' and m.perms=?",Long.class,SecurityUtils.getUserId(),permission);return count!=null&&count>0;}
    void permission(String permission){check(hasPermission(permission),403,"未授予此业务操作权限");}
    JSONObject audits(Map<String,String> query){
        int page,size;try{page=Math.max(1,Integer.parseInt(query.getOrDefault("pageNum","1")));size=Math.min(200,Math.max(1,Integer.parseInt(query.getOrDefault("pageSize","20"))));}catch(NumberFormatException e){throw new Failure(400,"分页参数无效");}
        Map<String,String> names=new HashMap<>();jdbc.queryForList("select user_id,nick_name from sys_user").forEach(u->names.put(userId(((Number)u.get("user_id")).longValue()),Objects.toString(u.get("nick_name"),"")));
        List<JSONObject> rows=jdbc.query("select id,actor_id,action,target_type,target_id,created_at from yg_audit order by id desc limit ? offset ?",(rs,n)->obj("id",rs.getLong("id"),"actor_id",rs.getString("actor_id"),"actor_name",names.getOrDefault(rs.getString("actor_id"),"已停用或未知账号"),"action",rs.getString("action"),"target_type",rs.getString("target_type"),"target_id",rs.getString("target_id"),"created_at",rs.getString("created_at")),size,((long)page-1)*size);
        return obj("code",200,"rows",rows,"total",jdbc.queryForObject("select count(*) from yg_audit",Long.class));
    }
    void lock(){jdbc.queryForObject("select id from yg_lock where id=1 for update",Integer.class);}
    List<JSONObject> all(String kind){return jdbc.query("select document from yg_record where kind=? order by record_id",(rs,n)->JSON.parseObject(rs.getString(1)),kind);}
    JSONObject get(String kind,String id){List<JSONObject> rows=jdbc.query("select document from yg_record where kind=? and record_id=?",(rs,n)->JSON.parseObject(rs.getString(1)),kind,id);check(!rows.isEmpty(),404,"记录不存在或无权访问");return rows.get(0);}
    void save(String kind,JSONObject o){jdbc.update("insert into yg_record(kind,record_id,document) values(?,?,?) on duplicate key update document=values(document)",kind,o.getString("id"),o.toJSONString());}
    boolean role(JSONObject a,String role){return role.equals(a.getString("role"));}
    void manager(JSONObject a){check(role(a,"county_admin"),403,"仅县局业务管理员可维护业务记录");}
    void business(JSONObject a){check(List.of("county_admin","station_lead","officer").contains(a.getString("role")),403,"无业务访问权限");}
    boolean taskScope(JSONObject a,JSONObject t){return role(a,"county_admin")||role(a,"station_lead")&&Objects.equals(a.get("department_id"),t.get("department_id"))||role(a,"officer")&&Objects.equals(a.get("id"),t.get("officer_id"));}
    boolean personScope(JSONObject a,JSONObject p){return role(a,"county_admin")||role(a,"station_lead")&&Objects.equals(a.get("department_id"),p.get("department_id"))||role(a,"officer")&&(Objects.equals(a.get("id"),p.get("officer_id"))||all("task").stream().anyMatch(t->Objects.equals(t.get("person_id"),p.get("id"))&&Objects.equals(t.get("officer_id"),a.get("id"))));}
    void officer(String id,String dept){check(accounts().stream().anyMatch(a->role(a,"officer")&&id.equals(a.get("id"))&&dept.equals(a.get("department_id"))),400,"责任民警须为所属派出所的在用民警");}
    void audit(JSONObject a,String action,String kind,String target){jdbc.update("insert into yg_audit(actor_id,action,target_type,target_id,created_at) values(?,?,?,?,?)",a.get("id"),action,kind,target,now());}
    void history(JSONObject a,JSONObject record,String action,JSONObject details){JSONArray history=record.getJSONArray("history");if(history==null){history=new JSONArray();record.put("history",history);}history.add(obj("id",id("history"),"action",action,"actor_id",a.get("id"),"actor_name",a.get("name"),"created_at",now(),"details",details));audit(a,action,"record",record.getString("id"));}
    static JSONObject ok(Object data){return obj("code",200,"data",data);}
    static JSONObject success(){return obj("code",200,"msg","操作成功");}
    static JSONObject page(List<JSONObject> rows,Map<String,String> query){try{int page=Math.max(1,Integer.parseInt(query.getOrDefault("pageNum","1"))),size=Math.min(200,Math.max(1,Integer.parseInt(query.getOrDefault("pageSize","20"))));int from=Math.min(rows.size(),(page-1)*size);return obj("code",200,"rows",rows.subList(from,Math.min(rows.size(),from+size)),"total",rows.size());}catch(NumberFormatException e){throw new Failure(400,"分页参数无效");}}
}
