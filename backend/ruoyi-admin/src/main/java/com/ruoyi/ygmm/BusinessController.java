package com.ruoyi.ygmm;

import com.alibaba.fastjson2.*;
import com.ruoyi.common.annotation.Anonymous;
import com.ruoyi.common.utils.SecurityUtils;
import com.ruoyi.common.core.domain.model.LoginUser;
import com.ruoyi.framework.web.service.TokenService;
import com.ruoyi.common.core.redis.RedisCache;
import com.ruoyi.common.constant.CacheConstants;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.ResponseEntity;
import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import static com.ruoyi.ygmm.BusinessStore.*;

@RestController
public class BusinessController {
 final BusinessStore s;final PersonService persons;final TaskService tasks;final AlertService alerts;final ImportService imports;final ScreenService screen;final TokenService tokens;final RedisCache redis;
 public BusinessController(BusinessStore s,PersonService persons,TaskService tasks,AlertService alerts,ImportService imports,ScreenService screen,TokenService tokens,RedisCache redis){this.s=s;this.persons=persons;this.tasks=tasks;this.alerts=alerts;this.imports=imports;this.screen=screen;this.tokens=tokens;this.redis=redis;}
 @Anonymous @GetMapping("/health") public Object health(){s.jdbc.queryForObject("select 1",Integer.class);redis.hasKey("ygmm:health");return obj("code",200,"ok",true,"environment","演示环境");}
 @GetMapping("/me") public Object me(){return obj("code",200,"account",s.actor(),"environment","演示环境");}
 @PutMapping("/password") @Transactional public Object password(@RequestBody JSONObject data){s.lock();JSONObject a=s.actor();String old=required(data,"current_password",100),next=required(data,"new_password",100);check(next.length()>=10,400,"新密码至少10位");var user=s.users.selectUserById(SecurityUtils.getUserId());check(SecurityUtils.matchesPassword(old,user.getPassword()),400,"当前密码不正确");s.users.resetUserPwd(user.getUserId(),SecurityUtils.encryptPassword(next));s.audit(a,"change_password","account",str(a,"id"));for(String key:redis.keys(CacheConstants.LOGIN_TOKEN_KEY+"*")){LoginUser login=redis.getCacheObject(key);if(login!=null&&Objects.equals(login.getUserId(),user.getUserId()))redis.deleteObject(key);}return success();}
 @RequestMapping({"/persons","/persons/**","/departments","/accounts","/audit","/imports","/imports/**","/dictionaries","/task-officers","/task-lists","/tasks","/tasks/**","/alerts","/alerts/**","/alert-imports","/alert-imports/**","/screen/**"})
 @Transactional(rollbackFor=Exception.class)
 public Object route(HttpServletRequest request,@RequestBody(required=false) JSONObject body,@RequestParam Map<String,String> q){
  s.lock();JSONObject a=s.actor(),data=body==null?new JSONObject():JSON.parseObject(JSON.toJSONString(body));String path=request.getRequestURI(),method=request.getMethod();String[] parts=path.substring(1).split("/");boolean get=method.equals("GET"),post=method.equals("POST");
  String grant=null;
  if(path.startsWith("/screen/"))grant="ygmm:screen:read";
  else if(parts[0].equals("persons")||parts[0].equals("imports"))grant=get&&!path.contains("template")?"ygmm:person:read":"ygmm:person:write";
  else if(parts[0].equals("alerts")||parts[0].equals("alert-imports"))grant=get&&!path.contains("template")?"ygmm:alert:read":path.endsWith("dispatch")?"ygmm:task:dispatch":"ygmm:alert:write";
  else if(parts[0].equals("tasks")||path.equals("/task-lists"))grant=get?"ygmm:task:read":path.endsWith("assign")||path.endsWith("transfer")?"ygmm:task:assign":path.endsWith("review")?"ygmm:task:review":path.equals("/task-lists")?"ygmm:task:dispatch":"ygmm:task:handle";
  else if(path.equals("/audit"))grant="ygmm:audit:read";
  if(grant!=null)s.permission(grant);
  if(path.startsWith("/screen/")){check(get,405,"大屏接口只读");return screen.query(a,parts[1],q);}
  if(path.equals("/departments")&&get){check(s.role(a,"county_admin")||s.role(a,"system_admin"),403,"无权查看组织");return s.departments();}
  if(path.equals("/accounts")&&get){check(s.role(a,"system_admin"),403,"仅系统管理员可管理账号");return s.accounts();}
  if(path.equals("/audit")&&get){check(s.role(a,"system_admin")||s.role(a,"county_admin"),403,"无审计权限");return s.audits(q);}
  if(path.equals("/persons/template")&&get)return imports.template(a,false,q.getOrDefault("format","xlsx"));
  if(path.equals("/persons")){if(get)return persons.list(a,q);if(post)return persons.save(a,null,data);}
  if(parts[0].equals("persons")&&parts.length==2){if(get){JSONObject p=persons.read(a,parts[1]);p.put("tasks",s.hasPermission("ygmm:task:read")?tasks.filtered(a,Map.of("person_id",parts[1])).stream().map(t->tasks.output(a,t)).toList():List.of());p.put("alerts",s.hasPermission("ygmm:alert:read")?alerts.list(a,Map.of("person_id",parts[1],"pageSize","200")).get("rows"):List.of());return p;}if(method.equals("PUT"))return persons.save(a,parts[1],data);if(method.equals("DELETE"))return persons.archive(a,parts[1]);}
  if(path.equals("/imports/persons")&&post)return imports.upload(a,data,false);
  if(parts[0].equals("imports")&&get){s.manager(a);return parts.length==1?s.all("import"):s.get("import",parts[1]);}
  if(path.equals("/dictionaries")&&get){s.business(a);return ok(obj("options",tasks.options(),"task_types",TYPES,"statuses",STATES));}
  if(path.equals("/task-officers")&&get){check(s.role(a,"county_admin")||s.role(a,"station_lead"),403,"无权查看承办民警选项");return ok(s.accounts().stream().filter(u->s.role(u,"officer")&&(s.role(a,"county_admin")||Objects.equals(u.get("department_id"),a.get("department_id")))).toList());}
  if(path.equals("/task-lists")){if(get)return ok(tasks.lists(a));if(post)return ok(tasks.create(a,data));}
  if(path.equals("/tasks")&&get)return page(tasks.filtered(a,q).stream().map(t->{JSONObject o=tasks.output(a,t);o.remove("feedback");o.remove("history");return o;}).toList(),q);
  if(parts[0].equals("tasks")&&parts.length>=2){if(get&&parts.length==2)return ok(tasks.detail(a,parts[1]));if(post&&parts.length==3){tasks.mutate(a,parts[1],parts[2],data);return success();}throw new Failure(409,"任务及已办结历史不可直接修改或删除");}
  if(path.equals("/alerts/template")&&get)return imports.template(a,true,q.getOrDefault("format","xlsx"));
  if(path.equals("/alerts/dispatch")&&post)return ok(alerts.dispatch(a,data));
  if(path.equals("/alerts")){if(get)return alerts.list(a,q);if(post)return ok(alerts.create(a,data,null));}
  if(parts[0].equals("alerts")&&parts.length>=2){if(get&&parts.length==2)return ok(alerts.detail(a,parts[1]));if(post&&parts.length==3&&parts[2].equals("verify"))return ok(alerts.verify(a,parts[1],data));throw new Failure(409,"预警及办理历史不可直接修改或删除");}
  if(parts[0].equals("alert-imports")){s.manager(a);if(post&&parts.length==1)return ok(imports.upload(a,data,true));if(get)return ok(parts.length==1?s.all("alert_import"):s.get("alert_import",parts[1]));}
  throw new Failure(404,"未找到");
 }
 @RestControllerAdvice(assignableTypes=BusinessController.class)
 public static class Errors {
  @ExceptionHandler(Failure.class) public ResponseEntity<JSONObject> failure(Failure e){return ResponseEntity.status(e.status).body(obj("code",e.status,"msg",e.getMessage(),"message",e.getMessage()));}
  @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class) public ResponseEntity<JSONObject> conflict(){return ResponseEntity.status(409).body(obj("code",409,"msg","记录已变化或重复，请刷新后核对","message","记录已变化或重复，请刷新后核对"));}
  @ExceptionHandler({IllegalArgumentException.class,ClassCastException.class,com.alibaba.fastjson2.JSONException.class}) public ResponseEntity<JSONObject> invalid(Exception e){return ResponseEntity.badRequest().body(obj("code",400,"msg","请求数据格式无效","message","请求数据格式无效"));}
 }
}
