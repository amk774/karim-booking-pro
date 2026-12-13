const $ = (s) => document.querySelector(s);
const toast = (msg) => { const el=$("#toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),4500); };
const configured = window.SUPABASE_URL?.startsWith("https://") && !window.SUPABASE_URL.includes("PASTE_") && window.SUPABASE_ANON_KEY && !window.SUPABASE_ANON_KEY.includes("PASTE_");
const db = configured && window.supabase ? window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY) : null;
const form=$("#bookingForm"), msg=$("#formMessage"), dateInput=$("#bookingDate");
$("#year").textContent=new Date().getFullYear();
dateInput.min=new Date().toLocaleDateString("en-CA");
function showMsg(text,error=false){msg.textContent=text;msg.className="form-message"+(error?" error":"");}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
form.addEventListener("submit",async e=>{
 e.preventDefault();
 if(!db){showMsg("الموقع يحتاج إعداد الاتصال بقاعدة البيانات أولًا. راجع ملف SETUP_AR.txt.",true);return;}
 const btn=$("#submitBooking");btn.disabled=true;btn.textContent="جاري تسجيل الطلب...";
 const d=Object.fromEntries(new FormData(form).entries());
 if(d.date<dateInput.min){showMsg("اختار تاريخ النهارده أو تاريخ بعده.",true);btn.disabled=false;btn.textContent="إرسال طلب الحجز ←";return;}
 const payload={customer_name:d.name.trim(),phone:d.phone.trim(),service:d.service,booking_date:d.date,booking_time:d.time,notes:d.notes.trim()||null,status:"pending"};
 const {error}=await db.from("bookings").insert(payload);
 if(error){
  if(error.code==="23505") showMsg("الموعد ده اتحجز بالفعل. اختار يوم أو وقت تاني.",true);
  else showMsg("لم نتمكن من تسجيل الحجز. تأكد من إعداد قاعدة البيانات وحاول مرة أخرى.",true);
 }else{form.reset();dateInput.min=new Date().toLocaleDateString("en-CA");showMsg("تم استلام طلبك بنجاح، وحالته الآن: قيد المراجعة. الإدارة هتتواصل معاك لتأكيده.");}
 btn.disabled=false;btn.innerHTML='إرسال طلب الحجز <span>←</span>';
});
document.querySelectorAll("[data-service]").forEach(a=>a.addEventListener("click",()=>{$('select[name="service"]').value=a.dataset.service;}));
$("#menuToggle").addEventListener("click",()=>$("#nav").classList.toggle("open"));
$("#nav").querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>$("#nav").classList.remove("open")));
const modal=$("#adminModal");
function openModal(){modal.classList.add("show");modal.setAttribute("aria-hidden","false");}
function closeModal(){modal.classList.remove("show");modal.setAttribute("aria-hidden","true");}
$("#adminOpen").addEventListener("click",openModal);$("#adminClose").addEventListener("click",closeModal);
modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});
function setLoginView(){ $("#adminLogin").hidden=false;$("#adminDashboard").hidden=true; }
async function loadBookings(){
 const list=$("#bookingList");list.innerHTML='<div class="empty">جاري تحميل الحجوزات...</div>';
 const {data,error}=await db.from("bookings").select("*").order("created_at",{ascending:false});
 if(error){list.innerHTML='<div class="empty">تعذر تحميل الحجوزات. تأكد من صلاحيات قاعدة البيانات.</div>';return;}
 $("#bookingCount").textContent=`${data.length} طلب حجز`;
 if(!data.length){list.innerHTML='<div class="empty">لا توجد حجوزات حتى الآن.</div>';return;}
 list.innerHTML="";
 for(const b of data){
  const el=document.createElement("article");el.className="booking-item";
  const status=b.status==="confirmed"?"مؤكد":b.status==="rejected"?"مرفوض":"قيد المراجعة";
  el.innerHTML=`<strong>${escapeHtml(b.customer_name)} — ${escapeHtml(b.service)}</strong><p>الهاتف: ${escapeHtml(b.phone)}</p><p>الموعد: ${escapeHtml(b.booking_date)} | ${escapeHtml(b.booking_time)}</p><p>الحالة: <b>${status}</b></p><p>ملاحظات: ${escapeHtml(b.notes||"لا توجد")}</p><div class="booking-actions"><button class="confirm" data-status="confirmed">تأكيد</button><button class="reject" data-status="rejected">رفض</button><button class="pending" data-status="pending">قيد المراجعة</button></div>`;
  el.querySelectorAll("button").forEach(button=>button.addEventListener("click",async()=>{
   const {error}=await db.from("bookings").update({status:button.dataset.status}).eq("id",b.id);
   if(error)toast("تعذر تحديث حالة الحجز.");else{toast("تم تحديث حالة الحجز.");loadBookings();}
  }));
  list.append(el);
 }
}
$("#loginBtn").addEventListener("click",async()=>{
 if(!db){$("#loginMessage").textContent="إعداد Supabase غير مكتمل.";return;}
 const email=$("#adminEmail").value.trim(),password=$("#adminPassword").value;
 $("#loginMessage").textContent="جاري تسجيل الدخول...";
 const {error}=await db.auth.signInWithPassword({email,password});
 if(error){$("#loginMessage").textContent="بيانات الدخول غير صحيحة أو الحساب غير مُفعّل.";return;}
 const {data:profile,error:profileError}=await db.from("admins").select("user_id").eq("user_id",(await db.auth.getUser()).data.user.id).maybeSingle();
 if(profileError||!profile){await db.auth.signOut();$("#loginMessage").textContent="هذا الحساب ليس ضمن مديري الموقع.";return;}
 $("#adminLogin").hidden=true;$("#adminDashboard").hidden=false;await loadBookings();
});
$("#adminPassword").addEventListener("keydown",e=>{if(e.key==="Enter")$("#loginBtn").click();});
$("#refreshBtn").addEventListener("click",loadBookings);
$("#logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();setLoginView();$("#adminEmail").value="";$("#adminPassword").value="";});
$("#adminOpen").addEventListener("click",async()=>{
 if(db){const {data:{session}}=await db.auth.getSession();if(session){const {data:userData}=await db.auth.getUser();const {data:admin}=await db.from("admins").select("user_id").eq("user_id",userData.user.id).maybeSingle();if(admin){$("#adminLogin").hidden=true;$("#adminDashboard").hidden=false;loadBookings();}}}
});
