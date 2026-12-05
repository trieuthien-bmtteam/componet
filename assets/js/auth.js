(() => {
  const root=document.getElementById("authRoot"),app=document.getElementById("appShell");
  let user=null,workspaceName="THIÊN ENGINEERING HUB";
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function api(url,options={}){
    const r=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers:{...(options.headers||{})}});let data={};try{data=await r.json();}catch(e){}
    if(!r.ok){const err=new Error(data.error||`Lỗi máy chủ (${r.status})`);err.status=r.status;err.code=data.code||"API_ERROR";throw err;}return data;
  }
  function showApp(){root.hidden=true;app.style.display="";}
  function showAuth(){root.hidden=false;app.style.display="none";}
  function renderLogin(message=""){
    showAuth();root.innerHTML=`<div class="auth-shell"><div class="auth-card"><div class="auth-brand"><div class="auth-mark"><i class="ti ti-circuit-battery"></i></div><div><strong>${esc(workspaceName)}</strong><span>PROJECT WORKSPACE</span></div></div><div class="auth-kicker">SECURE WORKSPACE</div><h1>Đăng nhập</h1><p class="auth-desc">Đăng nhập bằng tài khoản được quản trị viên cấp để xem các dự án, tài liệu và kho linh kiện được phân quyền.</p>${message?`<div class="auth-error">${esc(message)}</div>`:""}<form id="authLoginForm"><div class="field"><label>Tên tài khoản</label><input name="username" autocomplete="username" required minlength="3" maxlength="32" placeholder="Nhập tên tài khoản"></div><div class="field"><label>Mật khẩu</label><input name="password" type="password" autocomplete="current-password" required placeholder="Nhập mật khẩu"></div><label class="auth-remember"><input type="checkbox" name="remember" checked> Giữ đăng nhập trên thiết bị này (30 ngày)</label><button class="btn btn-primary auth-submit" type="submit">Đăng nhập <i class="ti ti-arrow-right"></i></button></form><div class="auth-foot"><i class="ti ti-shield-lock"></i> Phiên đăng nhập được mã hóa bằng cookie bảo mật. Không lưu mật khẩu trên thiết bị.</div></div></div>`;
  }
  function renderSetup(message=""){
    showAuth();root.innerHTML=`<div class="auth-shell"><div class="auth-card"><div class="auth-brand"><div class="auth-mark"><i class="ti ti-shield-lock"></i></div><div><strong>${esc(workspaceName)}</strong><span>INITIAL ADMIN SETUP</span></div></div><div class="auth-kicker">FIRST-TIME CONFIGURATION</div><h1>Tạo quản trị viên</h1><p class="auth-desc">Chỉ tạo một lần trên máy chính. Mã khởi tạo được cấu hình riêng trong Cloudflare và không nằm trong repository.</p>${message?`<div class="auth-error">${esc(message)}</div>`:""}<form id="authSetupForm"><div class="field"><label>Mã khởi tạo một lần</label><input name="bootstrapKey" type="password" autocomplete="off" required placeholder="BOOTSTRAP_SECRET"></div><div class="field"><label>Tên tài khoản quản trị</label><input name="username" autocomplete="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9_.-]+" placeholder="admin"></div><div class="field"><label>Mật khẩu quản trị (ít nhất 10 ký tự)</label><input name="password" type="password" autocomplete="new-password" required minlength="10"></div><div class="field"><label>Nhập lại mật khẩu</label><input name="confirm" type="password" autocomplete="new-password" required minlength="10"></div><button class="btn btn-primary auth-submit" type="submit">Tạo tài khoản quản trị <i class="ti ti-arrow-right"></i></button></form><div class="auth-foot"><i class="ti ti-lock"></i> Sau khi tạo admin, chế độ khởi tạo sẽ tự khóa.</div></div></div>`;
  }
  function renderUnavailable(message){showAuth();root.innerHTML=`<div class="auth-shell"><div class="auth-card"><div class="auth-brand"><div class="auth-mark"><i class="ti ti-cloud-off"></i></div><div><strong>${esc(workspaceName)}</strong><span>SERVER NOT READY</span></div></div><h1>Chưa kết nối máy chủ</h1><p class="auth-desc">${esc(message)}</p><button class="btn btn-primary auth-submit" onclick="location.reload()">Thử lại</button></div></div>`;}
  function deviceName(){const ua=navigator.userAgent;const os=/Windows/i.test(ua)?"Windows":/Android/i.test(ua)?"Android":/iPhone|iPad/i.test(ua)?"iOS":/Mac/i.test(ua)?"macOS":"Thiết bị";const browser=/Edg/i.test(ua)?"Edge":/Chrome/i.test(ua)?"Chrome":/Firefox/i.test(ua)?"Firefox":/Safari/i.test(ua)?"Safari":"Browser";return os+" · "+browser;}
  async function init(){
    try{
      const status=await api("/api/auth/status");
      workspaceName=String(status.workspaceName||workspaceName).trim()||workspaceName;
      document.title=workspaceName;
      const meta=document.querySelector('meta[name="description"]');if(meta)meta.content=workspaceName+" · Engineering project workspace.";
      if(status.setupRequired){renderSetup();return {authenticated:false,setupRequired:true};}
      try{const me=await api("/api/auth/me");if(me.authenticated){user=me.user;showApp();return {authenticated:true,user};}}catch(e){}
      renderLogin();return {authenticated:false};
    }catch(e){renderUnavailable(e.message||"Hãy kiểm tra cấu hình Cloudflare Pages Functions và D1.");return {authenticated:false,error:e};}
  }
  function authenticated(nextUser){user=nextUser;showApp();window.dispatchEvent(new CustomEvent("thien-authenticated",{detail:{user}}));}
  root.addEventListener("submit",async e=>{
    e.preventDefault();const form=e.target;
    if(form.id==="authLoginForm"){
      const fd=new FormData(form),button=form.querySelector("button[type=submit]");button.disabled=true;button.textContent="Đang đăng nhập…";
      try{const result=await api("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:fd.get("username"),password:fd.get("password"),remember:fd.get("remember")==="on",deviceName:deviceName()})});authenticated(result.user);}
      catch(err){renderLogin(err.message);}
    }
    if(form.id==="authSetupForm"){
      const fd=new FormData(form);if(fd.get("password")!==fd.get("confirm")){renderSetup("Hai mật khẩu không trùng khớp.");return;}
      const button=form.querySelector("button[type=submit]");button.disabled=true;button.textContent="Đang tạo tài khoản…";
      try{const result=await api("/api/auth/setup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({bootstrapKey:fd.get("bootstrapKey"),username:fd.get("username"),password:fd.get("password"),deviceName:deviceName()})});authenticated(result.user);}
      catch(err){renderSetup(err.message);}
    }
  });
  async function logout(){try{await api("/api/auth/logout",{method:"POST"});}finally{user=null;location.reload();}}
  window.ThienAuth={init,api,logout,get user(){return user;},listUsers:()=>api("/api/admin/users"),createUser:body=>api("/api/admin/users",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),updateUser:(id,body)=>api("/api/admin/users/"+encodeURIComponent(id),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),deleteUser:id=>api("/api/admin/users/"+encodeURIComponent(id),{method:"DELETE"}),resetUserPassword:(id,password)=>api("/api/admin/users/"+encodeURIComponent(id)+"/reset-password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})}),listSessions:()=>api("/api/admin/sessions"),revokeSession:id=>api("/api/admin/sessions/"+encodeURIComponent(id),{method:"DELETE"})};
})();