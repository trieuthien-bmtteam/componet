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
    const cover=safeHttps(p.coverUrl),tags=(p.technologies||[]).map(x=>`<span class="ep-tag">${esc(x)}</span>`).join("");
    const links=(p.links||[]).map(x=>{const href=safeHttps(x.url);return href?`<a class="ep-resource-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-arrow-up-right"></i>${esc(x.label||"Mở tài liệu")}</a>`:"";}).join("");
    const bom=safeHttps(p.bomUrl);
    return `<article class="ep-project-card ${index===0?"ep-project-featured":""}" data-portfolio-card data-search="${esc([p.title,p.description,...(p.technologies||[])].join(" ").toLowerCase())}">
      <div class="ep-project-media">${cover?`<img src="${esc(cover)}" alt="${esc(p.title)}" loading="lazy" referrerpolicy="no-referrer">`:`<div class="ep-project-art"><span class="ep-art-grid"></span><span class="ep-art-chip"><i class="ti ti-cpu"></i></span><span class="ep-art-trace trace-a"></span><span class="ep-art-trace trace-b"></span><span class="ep-art-label">ENGINEERING / ${String(index+1).padStart(2,"0")}</span></div>`}<span class="ep-project-number">${String(index+1).padStart(2,"0")}</span><span class="ep-project-year">${esc(p.year||"PROJECT")}</span></div>
      <div class="ep-project-copy"><div class="ep-project-overline"><span>${index===0?"FEATURED PROJECT":"SELECTED WORK"}</span><span>\u2022</span><span>ENGINEERING</span></div><h3>${esc(p.title)}</h3><p>${esc(p.description||"Dự án kỹ thuật.")}</p><div class="ep-tags">${tags}</div>${links||bom?`<div class="ep-resource-list">${links}${bom?`<a class="ep-resource-link" href="${esc(bom)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-file-spreadsheet"></i>BOM</a>`:""}</div>`:""}</div>
    </article>`;
  }
  function portfolioComponentCard(c,index){
    const links=(c.links||[]).map(x=>{const href=safeHttps(x.url);return href?`<a class="ep-resource-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-arrow-up-right"></i>${esc(x.label||"Tài liệu")}</a>`:"";}).join("");
    return `<article class="ep-component-card" data-portfolio-component-card data-search="${esc([c.title,c.category,c.value,c.package,c.manufacturer,c.mpn,c.description].join(" ").toLowerCase())}">
      <div class="ep-component-top"><span class="ep-component-index">PART / ${String(index+1).padStart(2,"0")}</span><span class="ep-component-icon"><i class="ti ti-cpu"></i></span><span class="ep-component-category">${esc(c.category||"Linh kiện")}</span></div>
      <div class="ep-component-copy"><h3>${esc(c.title)}</h3><p>${esc(c.description||c.value||"Thông tin linh kiện kỹ thuật.")}</p><div class="ep-component-specs">${c.value?`<span><small>Giá trị</small><strong>${esc(c.value)}</strong></span>`:""}${c.package?`<span><small>Package</small><strong>${esc(c.package)}</strong></span>`:""}${c.manufacturer?`<span><small>Nhà sản xuất</small><strong>${esc(c.manufacturer)}</strong></span>`:""}</div>${links?`<div class="ep-resource-list">${links}</div>`:""}</div>
    </article>`;
  }
  async function renderPortfolio(){
    showAuth();
    root.innerHTML=`<div class="ep-loading"><span></span><p>Đang tải hồ sơ kỹ thuật...</p></div>`;
    try{
      const data=await api("/api/public/portfolio");
      const projects=data.enabled?(data.projects||[]):[];
      const components=data.enabled?(data.components||[]):[];
      const contact=safeHttps(data.contactUrl);
      const skills=[...new Set(projects.flatMap(p=>p.technologies||[]))].slice(0,10);
      const featured=projects[0]||null;
      const featuredCover=featured?safeHttps(featured.coverUrl):"";
      const cards=projects.map(portfolioCard).join("");
      const componentCards=components.map(portfolioComponentCard).join("");
      const projectSection=projects.length?`<section class="ep-section" id="projects"><div class="ep-section-heading"><div><span class="ep-eyebrow">01 / SELECTED WORK</span><h2>Dự án tiêu biểu<span>.</span></h2><p>Những sản phẩm và hệ thống được phát triển từ ý tưởng đến triển khai.</p></div><label class="ep-search"><i class="ti ti-search"></i><input id="portfolioSearch" type="search" placeholder="Tìm dự án, công nghệ..."></label></div><div class="ep-project-grid" id="portfolioProjectGrid">${cards}</div></section>`:"";
      const componentSection=components.length?`<section class="ep-section ep-component-section" id="components"><div class="ep-section-heading"><div><span class="ep-eyebrow">02 / COMPONENT LIBRARY</span><h2>Thư viện linh kiện<span>.</span></h2><p>Một số thành phần kỹ thuật và tài nguyên được chọn để chia sẻ.</p></div><label class="ep-search"><i class="ti ti-search"></i><input id="portfolioComponentSearch" type="search" placeholder="Tìm mã, MPN, package..."></label></div><div class="ep-component-grid">${componentCards}</div></section>`:"";
      const aboutSection=data.enabled&&data.about?`<section class="ep-about" id="about"><div class="ep-about-label"><span class="ep-eyebrow">03 / ABOUT</span><span class="ep-about-mark">T.</span></div><div class="ep-about-content"><h2>Định hướng<br>kỹ thuật<span>.</span></h2><p>${esc(data.about)}</p>${skills.length?`<div class="ep-about-skills"><span>FOCUS AREAS</span>${skills.map(x=>`<span class="ep-tag">${esc(x)}</span>`).join("")}</div>`:""}</div></section>`:"";
      const heroArt=featuredCover?`<img class="ep-hero-image" src="${esc(featuredCover)}" alt="${esc(featured.title)}" fetchpriority="high" referrerpolicy="no-referrer"><div class="ep-hero-image-overlay"></div>`:`<div class="ep-circuit-visual" aria-hidden="true"><div class="ep-circuit-grid"></div><div class="ep-circuit-board"><span class="ep-board-trace ep-trace-1"></span><span class="ep-board-trace ep-trace-2"></span><span class="ep-board-trace ep-trace-3"></span><span class="ep-board-chip chip-main"><i class="ti ti-cpu"></i><small>MCU</small></span><span class="ep-board-chip chip-side">I/O</span><span class="ep-board-pin pin-a"></span><span class="ep-board-pin pin-b"></span><span class="ep-board-pin pin-c"></span><span class="ep-board-pin pin-d"></span></div><span class="ep-visual-coordinate">PCB / EMBEDDED / IOT</span></div>`;
      const heroTitle=data.headline||"Electronics · Embedded Systems · Engineering";
      const heroIntro=data.intro||"Giới thiệu bản thân, định hướng kỹ thuật và những sản phẩm được phát triển từ ý tưởng đến thực tế.";
      const heroHref=projects.length?"#projects":components.length?"#components":data.about?"#about":"#top";
      const heroAction=projects.length?"Khám phá dự án":components.length?"Xem thư viện":data.about?"Tìm hiểu thêm":"Về đầu trang";
      const emptyState=!projects.length&&!components.length?`<section class="ep-empty"><i class="ti ti-layout-grid"></i><h2>Portfolio đang được cập nhật</h2><p>Các dự án và linh kiện sẽ xuất hiện tại đây khi được chọn công khai.</p></section>`:"";
      document.title=(data.brandName||"THIÊN ENGINEERING HUB")+" · Portfolio";
      root.innerHTML=`<div class="ep-site">
        <header class="ep-header"><a class="ep-brand" href="?view=portfolio" aria-label="Trang chủ Portfolio"><span class="ep-brand-symbol">T<span>.</span></span><span><strong>${esc(data.brandName||"THIÊN ENGINEERING HUB")}</strong><small>PERSONAL ENGINEERING PORTFOLIO</small></span></a><nav class="ep-nav" aria-label="Điều hướng chính"><a href="#top">Tổng quan</a>${projects.length?`<a href="#projects">Dự án</a>`:""}${components.length?`<a href="#components">Linh kiện</a>`:""}${data.about?`<a href="#about">Giới thiệu</a>`:""}</nav><div class="ep-header-actions">${contact?`<a class="ep-contact-link" href="${esc(contact)}" target="_blank" rel="noopener noreferrer">Liên hệ <i class="ti ti-arrow-up-right"></i></a>`:""}<a class="ep-admin-link" href="?view=login" aria-label="Đăng nhập quản trị"><i class="ti ti-lock"></i></a></div></header>
        <main id="top">
          <section class="ep-hero"><div class="ep-hero-copy"><div class="ep-kicker"><span class="ep-kicker-dot"></span> PERSONAL PROFILE <span>/</span> ENGINEERING</div><h1>${esc(heroTitle)}</h1><p class="ep-hero-intro">${esc(heroIntro)}</p><div class="ep-hero-actions"><a class="ep-button ep-button-primary" href="${heroHref}">${heroAction} <i class="ti ti-arrow-down-right"></i></a>${contact?`<a class="ep-button ep-button-secondary" href="${esc(contact)}" target="_blank" rel="noopener noreferrer">Kết nối <i class="ti ti-arrow-up-right"></i></a>`:""}</div><div class="ep-hero-foot"><div class="ep-hero-stat"><strong>${String(projects.length).padStart(2,"0")}</strong><span>Dự án công khai</span></div><div class="ep-hero-stat"><strong>${String(components.length).padStart(2,"0")}</strong><span>Linh kiện chia sẻ</span></div><div class="ep-hero-note">Từ thiết kế mạch<br>đến hệ thống hoàn chỉnh.</div></div></div><div class="ep-hero-visual"><div class="ep-visual-topline"><span>THIEN / ENGINEERING LAB</span><span>01 — ${String(Math.max(projects.length,1)).padStart(2,"0")}</span></div>${heroArt}<div class="ep-visual-caption"><span>FEATURED WORK</span><strong>${esc(featured?.title||"Ideas into working systems")}</strong><small>${esc(featured?.year||"ELECTRONICS · EMBEDDED · IOT")}</small></div></div></section>
          ${data.enabled?`${projectSection}${componentSection}${aboutSection}${emptyState}`:`<section class="ep-empty"><i class="ti ti-eye-off"></i><h2>Portfolio chưa được công khai</h2><p>Chủ sở hữu chưa bật chế độ giới thiệu công khai.</p></section>`}
        </main>
        <footer class="ep-footer"><a class="ep-footer-brand" href="#top">${esc(data.brandName||"THIÊN ENGINEERING HUB")}<span>.</span></a><span>Built with curiosity & engineering.</span><div>${contact?`<a href="${esc(contact)}" target="_blank" rel="noopener noreferrer">Liên hệ <i class="ti ti-arrow-up-right"></i></a>`:""}<a href="?view=login">Admin <i class="ti ti-arrow-up-right"></i></a></div></footer>
      </div>`;
    }catch(err){
      root.innerHTML=`<div class="ep-empty"><i class="ti ti-cloud-off"></i><h2>Không thể tải Portfolio</h2><p>${esc(err.message||"Vui lòng thử lại sau.")}</p><a class="ep-button ep-button-primary" href="?view=login">Quay lại đăng nhập</a></div>`;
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
  root.addEventListener("input",e=>{if(e.target.id==="portfolioSearch"||e.target.id==="portfolioComponentSearch"){const q=String(e.target.value||"").normalize("NFD").replace(/\p{M}/gu,"").replace(/đ/g,"d").toLowerCase().trim();const selector=e.target.id==="portfolioSearch"?"[data-portfolio-card]":"[data-portfolio-component-card]";const cards=[...root.querySelectorAll(selector)];let visible=0;cards.forEach(card=>{const hay=String(card.dataset.search||"").normalize("NFD").replace(/\p{M}/gu,"").replace(/đ/g,"d").toLowerCase();card.hidden=!hay.includes(q);if(!card.hidden)visible++;});let empty=root.querySelector("[data-search-empty=\""+e.target.id+"\"]");if(!empty){empty=document.createElement("div");empty.className="ep-search-empty";empty.dataset.searchEmpty=e.target.id;empty.textContent="Không tìm thấy kết quả phù hợp.";const grid=e.target.closest(".ep-section")?.querySelector(".ep-project-grid,.ep-component-grid");if(grid)grid.appendChild(empty);}empty.hidden=visible>0||!q;}});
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