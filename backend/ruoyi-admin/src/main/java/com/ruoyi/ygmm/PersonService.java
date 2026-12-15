package com.ruoyi.ygmm;

import com.alibaba.fastjson2.*;
import org.springframework.stereotype.Service;
import java.util.*;
import java.time.*;
import static com.ruoyi.ygmm.BusinessStore.*;

@Service
public class PersonService {
 final BusinessStore s;
 public PersonService(BusinessStore s){this.s=s;}
 JSONObject read(JSONObject a,String id){s.business(a);JSONObject p=s.get("person",id);check(s.personScope(a,p),404,"档案不存在或无权访问");s.audit(a,"read","person",id);return output(p,false);}
 JSONObject output(JSONObject p,boolean full){JSONObject o=JSON.parseObject(p.toJSONString());String phone=o.getString("phone");if(!full){o.put("phone",phone!=null&&phone.length()>=7?phone.substring(0,3)+"****"+phone.substring(phone.length()-4):"****");o.put("notes","");o.put("notes_present",!str(p,"notes").isBlank());}o.put("officer",s.accountName(str(p,"officer_id")));o.put("department_name",s.departmentName(str(p,"department_id")));return o;}
 List<JSONObject> list(JSONObject a,Map<String,String> query){s.business(a);String q=query.getOrDefault("q","").trim();s.audit(a,"list","person","*");return s.all("person").stream().filter(p->p.getBooleanValue("active")&&s.personScope(a,p)).filter(p->q.isEmpty()||str(p,"name").contains(q)||str(p,"home_area").contains(q)).filter(p->!query.containsKey("topic")||p.getJSONArray("topics").contains(query.get("topic"))).map(p->output(p,false)).toList();}
 JSONObject save(JSONObject a,String id,JSONObject data){s.manager(a);String name=required(data,"name",40);int year;try{year=Integer.parseInt(str(data,"birth_year"));}catch(Exception e){throw new Failure(400,"出生年份无效");}check(year>=1900&&year<=Year.now().getValue(),400,"出生年份无效");check(s.all("person").stream().noneMatch(p->p.getBooleanValue("active")&&!Objects.equals(id,p.get("id"))&&name.equals(str(p,"name").trim())&&Integer.toString(year).equals(str(p,"birth_year"))),409,"疑似重复档案（姓名与出生年份相同），原档案未覆盖");String dept=required(data,"department_id",100);check(s.departments().stream().anyMatch(d->dept.equals(d.get("id"))),400,"责任单位不存在");String officer=str(data,"officer_id");if(!officer.isEmpty())s.officer(officer,dept);
  JSONObject relations=data.getJSONObject("topic_categories");if(relations==null){relations=new JSONObject();JSONArray topics=data.getJSONArray("topics"),cats=data.getJSONArray("categories");check(topics!=null&&!topics.isEmpty()&&cats!=null&&!cats.isEmpty(),400,"专题及分类必填");for(Object topic:topics)relations.put(topic.toString(),cats);}
  check(!relations.isEmpty(),400,"至少选择一个专题及分类");LinkedHashSet<String> cats=new LinkedHashSet<>();for(String topic:relations.keySet()){check(TOPICS.contains(topic),400,"专题须从四个业务专题中选择");JSONArray values=relations.getJSONArray(topic);check(values!=null&&!values.isEmpty()&&values.size()<=8,400,"专题分类须选择1至8项");for(Object v:values){check(v instanceof String&&!v.toString().isBlank()&&v.toString().length()<=40,400,"分类无效");cats.add(v.toString());}}
  JSONObject p=id==null?obj("id",id("p"),"created_at",now(),"active",true):s.get("person",id);check(p.getBooleanValue("active"),409,"档案已归档");String phone=required(data,"phone",40);if(phone.contains("*")){String original=str(p,"phone");String masked=original.length()>=7?original.substring(0,3)+"****"+original.substring(original.length()-4):"****";check(id!=null&&phone.equals(masked),400,"联系电话不能包含脱敏占位符，请输入完整号码");phone=original;}
  p.putAll(obj("name",name,"birth_year",year,"gender",required(data,"gender",10),"phone",phone,"home_area",required(data,"home_area",120),"department_id",dept,"officer_id",officer.isEmpty()?null:officer,"topics",new JSONArray(relations.keySet()),"categories",new JSONArray(cats),"topic_categories",relations,"updated_at",now()));
  String notesAction=str(data,"notes_action");check(List.of("","preserve","replace","clear").contains(notesAction),400,"备注操作无效");if(notesAction.equals("replace"))p.put("notes",required(data,"notes",500));else if(notesAction.equals("clear"))p.put("notes","");else if(id==null){String notes=str(data,"notes");check(notes.length()<=500,400,"备注不能超过500字");p.put("notes",notes);}
  for(String key:List.of("local_household","local_temporary","local_school","provincial_theft")){Object value=data.get(key);if(value!=null)check(value instanceof Boolean||value instanceof Number,400,"范围标识须为布尔值");p.put(key,value==null?p.getOrDefault(key,key.equals("local_household")):value);}
  s.save("person",p);s.audit(a,id==null?"create":"update","person",p.getString("id"));return obj("id",p.get("id"),"ok",true);
 }
 JSONObject archive(JSONObject a,String id){s.manager(a);JSONObject p=s.get("person",id);p.put("active",false);p.put("updated_at",now());s.save("person",p);s.audit(a,"archive","person",id);return obj("ok",true);}
}
