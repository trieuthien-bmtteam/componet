(() => {
  const root=document.getElementById("authRoot"),app=document.getElementById("appShell");
  let user=null;
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function api(url,options={}){
    const r=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers:{...(options.headers||{})}});let data={};try{data=await r.json();}catch(e){}
    if(!r.ok){const err=new Error(data.error||`Lỗi máy chủ (${r.status})`);err.status=r.status;err.code=data.code||"API_ERROR";throw err;}return data;
  }
  function showApp(){root.hidden=true;app.style.display="";}
  function showAuth(){root.hidden=false;app.style.display="none";}
  function renderLogin(message=""){
    showAuth();const brandName=window.THienWorkspaceName||"THIÊN ENGINEERING HUB";root.innerHTML=`<div class="auth-shell"><div class="auth-card"><div class="auth-brand"><div class="auth-mark"><i class="ti ti-circuit-battery"></i></div><div><strong>${esc(brandName)}</strong><span>PROJECT WORKSPACE</span></div></div><div class="auth-kicker">SECURE WORKSPACE</div><h1>Đăng nhập</h1><p class="auth-desc">Đăng nhập bằng tài khoản được quản trị viên cấp để truy cập workspace dự án và tài liệu được chia sẻ.</p>${message?`<div class="auth-error">${esc(message)}</div>`:""}<form id="authLoginForm"><div class="field"><label>Tên tài khoản</label><input name="username" autocomplete="username" required minlength="3" maxlength="32" placeholder="Nhập tên tài khoản"></div><div class="field"><label>Mật khẩu</label><input name="password" type="password" autocomplete="current-password" required placeholder="Nhập mật khẩu"></div><label class="auth-remember"><input type="checkbox" name="remember" checked> Giữ đăng nhập trên thiết bị này (30 ngày)</label><button class="btn btn-primary auth-submit" type="submit">Đăng nhập <i class="ti ti-arrow-right"></i></button></form><div class="auth-foot"><i class="ti ti-shield-lock"></i> Phiên đăng nhập được mã hóa bằng cookie bảo mật. Không lưu mật khẩu trên thiết bị.</div><a class="auth-guest-link" href="?view=portfolio"><i class="ti ti-eye"></i> Xem Portfolio với tư cách khách <i class="ti ti-arrow-up-right"></i></a></div></div>`;
  }
  function renderSetup(message=""){
    showAuth();const brandName=window.THienWorkspaceName||"THIÊN ENGINEERING HUB";root.innerHTML=`<div class="auth-shell"><div class="auth-card"><div class="auth-brand"><div class="auth-mark"><i class="ti ti-shield-lock"></i></div><div><strong>${esc(brandName)}</strong><span>INITIAL ADMIN SETUP</span></div></div><div class="auth-kicker">FIRST-TIME CONFIGURATION</div><h1>Tạo quản trị viên</h1><p class="auth-desc">Chỉ tạo một lần trên máy chính. Mã khởi tạo được cấu hình riêng trong Cloudflare và không nằm trong repository.</p>${message?`<div class="auth-error">${esc(message)}</div>`:""}<form id="authSetupForm"><div class="field"><label>Mã khởi tạo một lần</label><input name="bootstrapKey" type="password" autocomplete="off" required placeholder="BOOTSTRAP_SECRET"></div><div class="field"><label>Tên tài khoản quản trị</label><input name="username" autocomplete="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9_.-]+" placeholder="admin"></div><div class="field"><label>Mật khẩu quản trị (ít nhất 10 ký tự)</label><input name="password" type="password" autocomplete="new-password" required minlength="10"></div><div class="field"><label>Nhập lại mật khẩu</label><input name="confirm" type="password" autocomplete="new-password" required minlength="10"></div><button class="btn btn-primary auth-submit" type="submit">Tạo tài khoản quản trị <i class="ti ti-arrow-right"></i></button></form><div class="auth-foot"><i class="ti ti-lock"></i> Sau khi tạo admin, chế độ khởi tạo sẽ tự khóa.</div></div></div>`;
  }
  function safeHttps(value){try{const u=new URL(String(value||""));return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch(e){return "";}}
  function portfolioCard(p,index){
    const cover=safeHttps(p.coverUrl),tags=(p.technologies||[]).map(x=>`<span class="portfolio-tag">${esc(x)}</span>`).join("");
    const links=(p.links||[]).map(x=>{const href=safeHttps(x.url);return href?`<a class="portfolio-project-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-external-link"></i> ${esc(x.label||"Mở tài liệu")}</a>`:"";}).join("");
    const bom=safeHttps(p.bomUrl);
    return `<article class="portfolio-project-card" data-portfolio-card data-search="${esc([p.title,p.description,...(p.technologies||[])].join(" ").toLowerCase())}" style="--card-order:${index}">
      <div class="portfolio-cover">${cover?`<img src="${esc(cover)}" alt="${esc(p.title)}" loading="lazy" referrerpolicy="no-referrer">`:`<div class="portfolio-cover-placeholder"><span class="portfolio-cover-orbit"></span><i class="ti ti-cpu"></i><small>ENGINEERING PROJECT</small></div>`}<span class="portfolio-year">${esc(p.year||"PROJECT")}</span></div>
      <div class="portfolio-project-content"><div class="portfolio-project-kicker">SELECTED WORK</div><h3>${esc(p.title)}</h3><p>${esc(p.description||"Dự án kỹ thuật.")}</p><div class="portfolio-tags">${tags}</div>
      ${links||bom?`<div class="portfolio-project-links">${links}${bom?`<a class="portfolio-project-link" href="${esc(bom)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-file-spreadsheet"></i> BOM</a>`:""}</div>`:""}</div>
    </article>`;
  }
  function portfolioComponentCard(c,index){
    const links=(c.links||[]).map(x=>{const href=safeHttps(x.url);return href?`<a class="portfolio-project-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-external-link"></i> ${esc(x.label)}</a>`:"";}).join("");
    return `<article class="portfolio-project-card portfolio-component-card" data-portfolio-component-card data-search="${esc([c.title,c.category,c.value,c.package,c.manufacturer,c.mpn,c.description].join(" ").toLowerCase())}" style="--card-order:${index}">
      <div class="portfolio-component-top"><span class="portfolio-component-icon"><i class="ti ti-cpu"></i></span><span class="portfolio-component-category">${esc(c.category||"Linh kiện")}</span></div>
      <div class="portfolio-project-content"><div class="portfolio-project-kicker">COMPONENT SPOTLIGHT</div><h3>${esc(c.title)}</h3><p>${esc(c.description||c.value||"Thông tin linh kiện kỹ thuật.")}</p>
      <div class="portfolio-component-specs">${c.value?`<span><small>Giá trị</small><strong>${esc(c.value)}</strong></span>`:""}${c.package?`<span><small>Package</small><strong>${esc(c.package)}</strong></span>`:""}${c.manufacturer?`<span><small>Hãng</small><strong>${esc(c.manufacturer)}</strong></span>`:""}</div>
      ${links?`<div class="portfolio-project-links">${links}</div>`:""}</div>
    </article>`;
  }
  async function renderPortfolio(){
    showAuth();
    root.innerHTML=`<div class="portfolio-loading"><span class="portfolio-loader"></span><p>Đang tải Portfolio...</p></div>`;
    try{
      const data=await api("/api/public/portfolio");
      const projects=data.enabled?(data.projects||[]):[];
      const components=data.enabled?(data.components||[]):[];
      const contact=safeHttps(data.contactUrl);
      const cards=projects.map(portfolioCard).join("");
      const componentCards=components.map(portfolioComponentCard).join("");
      const skills=[...new Set(projects.flatMap(p=>p.technologies||[]))].slice(0,8);
      const skillMarkup=skills.map(x=>`<span class="portfolio-hero-skill">${esc(x)}</span>`).join("");
      const projectCount=projects.length,componentCount=components.length;
      const projectSection=projects.length?`<section class="portfolio-project-section" id="projects"><div class="portfolio-section-heading"><div><span class="portfolio-eyebrow">SELECTED PROJECTS</span><h2>Dự án tiêu biểu</h2><p>Các dự án được lựa chọn để giới thiệu công khai.</p></div><label class="portfolio-search"><i class="ti ti-search"></i><input id="portfolioSearch" type="search" placeholder="Tìm dự án..."></label></div><div class="portfolio-project-grid" id="portfolioProjectGrid">${cards}</div></section>`:"";
      const componentSection=components.length?`<section class="portfolio-project-section portfolio-component-section" id="components"><div class="portfolio-section-heading"><div><span class="portfolio-eyebrow">ENGINEERING LIBRARY</span><h2>Linh kiện tiêu biểu</h2><p>Một số linh kiện và thành phần kỹ thuật được chọn để giới thiệu.</p></div><label class="portfolio-search"><i class="ti ti-search"></i><input id="portfolioComponentSearch" type="search" placeholder="Tìm linh kiện..."></label></div><div class="portfolio-project-grid">${componentCards}</div></section>`:"";
      const emptySection=!projects.length&&!components.length?`<section class="portfolio-disabled"><i class="ti ti-eye-off"></i><h2>Portfolio đang được cập nhật</h2><p>Chưa có dự án hoặc linh kiện nào được chọn để công khai.</p></section>`:"";
      const mainSections=data.enabled?`${projectSection}${componentSection}${emptySection}`:`<section class="portfolio-disabled"><i class="ti ti-eye-off"></i><h2>Portfolio chưa được công khai</h2><p>Chủ sở hữu chưa bật chế độ giới thiệu công khai.</p></section>`;
      document.title=(data.brandName||"THIÊN ENGINEERING HUB")+" · Portfolio";
      root.innerHTML=`<div class="portfolio-site">
        <header class="portfolio-header"><a class="portfolio-brand" href="?view=portfolio"><span class="portfolio-brand-mark"><i class="ti ti-circuit-battery"></i></span><span><strong>${esc(data.brandName||"THIÊN ENGINEERING HUB")}</strong><small>PERSONAL ENGINEERING PORTFOLIO</small></span></a><nav class="portfolio-nav">${projects.length?`<a href="#projects">Dự án</a>`:""}${components.length?`<a href="#components">Linh kiện</a>`:""}${data.about?`<a href="#about">Giới thiệu</a>`:""}${contact?`<a href="${esc(contact)}" target="_blank" rel="noopener noreferrer">Liên hệ</a>`:""}</nav><a class="portfolio-login" href="?view=login"><i class="ti ti-lock"></i> Đăng nhập Admin</a></header>
        <main>
          <section class="portfolio-hero"><div class="portfolio-hero-copy"><span class="portfolio-eyebrow"><span></span> PERSONAL BRAND × ENGINEERING WORK</span><h1>${esc(data.headline||"Electronics · Embedded Systems · Engineering")}</h1><p>${esc(data.intro||"Giới thiệu bản thân, định hướng kỹ thuật và những sản phẩm được xây dựng từ ý tưởng đến thực tế.")}</p><div class="portfolio-hero-actions"><a class="portfolio-primary-link" href="${projects.length?"#projects":components.length?"#components":"#"}">${projects.length?"Khám phá dự án":components.length?"Xem linh kiện":"Portfolio"} <i class="ti ti-arrow-down-right"></i></a>${contact?`<a class="portfolio-secondary-link" href="${esc(contact)}" target="_blank" rel="noopener noreferrer">Kết nối <i class="ti ti-arrow-up-right"></i></a>`:""}</div><div class="portfolio-hero-extras">${skills.length?`<div class="portfolio-hero-skills"><span class="portfolio-hero-extra-label">FOCUS AREAS</span>${skillMarkup}</div>`:""}<div class="portfolio-hero-metrics"><div><strong>${projectCount}</strong><span>Dự án chia sẻ</span></div><div><strong>${componentCount}</strong><span>Linh kiện tiêu biểu</span></div></div></div></div><div class="portfolio-hero-art" aria-hidden="true"><div class="portfolio-orbit orbit-one"></div><div class="portfolio-orbit orbit-two"></div><div class="portfolio-chip"><i class="ti ti-cpu"></i><span>DESIGN</span></div><span class="portfolio-art-label label-top">HARDWARE</span><span class="portfolio-art-label label-bottom">IDEAS → PROTOTYPES</span><span class="portfolio-art-dot dot-one"></span><span class="portfolio-art-dot dot-two"></span><div class="portfolio-profile-float"><span class="portfolio-profile-mark">${esc((data.brandName||"T").trim().charAt(0).toUpperCase())}</span><span><small>PERSONAL PROFILE</small><strong>${esc(data.brandName||"THIÊN ENGINEERING HUB")}</strong><em>Ideas · Design · Engineering</em></span></div></div></section>
          ${mainSections}
          ${data.enabled&&data.about?`<section class="portfolio-about" id="about"><span class="portfolio-eyebrow">ABOUT</span><h2>Giới thiệu</h2><p>${esc(data.about)}</p></section>`:""}
        </main>
        <footer class="portfolio-footer"><span>© ${new Date().getFullYear()} ${esc(data.brandName||"THIÊN ENGINEERING HUB")}</span><span>Built with curiosity & engineering.</span><a href="?view=login">Admin access <i class="ti ti-arrow-up-right"></i></a></footer>
      </div>`;
    }catch(err){
      root.innerHTML=`<div class="portfolio-disabled"><i class="ti ti-cloud-off"></i><h2>Không thể tải Portfolio</h2><p>${esc(err.message||"Vui lòng thử lại sau.")}</p><a class="portfolio-primary-link" href="?view=login">Quay lại đăng nhập</a></div>`;
    }
  }
  function renderUnavailable(message){showAuth();root.innerHTML=`<div class="auth-shell"><div class="auth-card"><div class="auth-brand"><div class="auth-mark"><i class="ti ti-cloud-off"></i></div><div><strong>THIÊN ENGINEERING HUB</strong><span>SERVER NOT READY</span></div></div><h1>Chưa kết nối máy chủ</h1><p class="auth-desc">${esc(message)}</p><button class="btn btn-primary auth-submit" onclick="location.reload()">Thử lại</button></div></div>`;}
  function deviceName(){const ua=navigator.userAgent;const os=/Windows/i.test(ua)?"Windows":/Android/i.test(ua)?"Android":/iPhone|iPad/i.test(ua)?"iOS":/Mac/i.test(ua)?"macOS":"Thiết bị";const browser=/Edg/i.test(ua)?"Edge":/Chrome/i.test(ua)?"Chrome":/Firefox/i.test(ua)?"Firefox":/Safari/i.test(ua)?"Safari":"Browser";return os+" · "+browser;}
  async function init(){
    try{const cfg=await api("/api/public-config");window.THienWorkspaceName=cfg.workspaceName;document.title=cfg.workspaceName;}catch(e){}
    if(new URLSearchParams(location.search).get("view")==="portfolio"){await renderPortfolio();return {authenticated:false,guest:true};}
    try{
      const status=await api("/api/auth/status");
      if(status.setupRequired){renderSetup();return {authenticated:false,setupRequired:true};}
      try{const me=await api("/api/auth/me");if(me.authenticated){user=me.user;showApp();return {authenticated:true,user};}}catch(e){}
      renderLogin();return {authenticated:false};
    }catch(e){renderUnavailable(e.message||"Hãy kiểm tra cấu hình Cloudflare Pages, D1 và R2.");return {authenticated:false,error:e};}
  }
  function authenticated(nextUser){user=nextUser;showApp();window.dispatchEvent(new CustomEvent("thien-authenticated",{detail:{user}}));}
  root.addEventListener("input",e=>{if(e.target.id==="portfolioSearch"){const q=e.target.value.trim().toLowerCase();root.querySelectorAll("[data-portfolio-card]").forEach(card=>{card.hidden=!card.dataset.search.includes(q);});}if(e.target.id==="portfolioComponentSearch"){const q=e.target.value.trim().toLowerCase();root.querySelectorAll("[data-portfolio-component-card]").forEach(card=>{card.hidden=!card.dataset.search.includes(q);});}});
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