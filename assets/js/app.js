(() => {
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const uid = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
  const now = () => new Date().toISOString();
  const fmt = n => new Intl.NumberFormat("vi-VN").format(Number(n||0));
  const date = (d, time=false) => d ? new Intl.DateTimeFormat("vi-VN",time?{dateStyle:"short",timeStyle:"short"}:{dateStyle:"medium"}).format(new Date(d)) : "—";
  const COLORS=["#5875ed","#16a6c9","#e0a03b","#8064d8","#23a47c","#d66f8a","#718096","#b27b55"];
  let db=null, mode="locked", currentUser=null, adminData={users:[],sessions:[]}, page="dashboard", search="", categoryFilter="all", stockFilter="all", locationFilter="all", viewMode="table", historyFilter="all", selected=new Set(), activeAdjust="increase", scanner=null, pendingAiImport=null, aiScriptPromises={};
  let renderedPage="";
  const recentViews = JSON.parse(localStorage.getItem("thien-v2-recent")||"[]");
  const UI_PREF_KEY = "thien-v2-ui-prefs";
  const UI_DEFAULTS = {zoom:100,fontSize:140,fontFamily:"be",sidebar:270,content:1550,density:"comfortable"};
  let uiPrefs = {...UI_DEFAULTS,...(()=>{try{return JSON.parse(localStorage.getItem(UI_PREF_KEY)||"{}");}catch(e){return {};}})()};
  const UI_FONT_MIGRATION_KEY = "thien-v2-font-size-boost-20261209";
  if(localStorage.getItem(UI_FONT_MIGRATION_KEY)!=="1"){uiPrefs.fontSize=Math.max(140,Number(uiPrefs.fontSize)||140);localStorage.setItem(UI_FONT_MIGRATION_KEY,"1");}
  let pendingUserPermissions=null,pendingUserProjectIds=[];
  const MEMBER_PERMISSION_DEFAULTS={
    viewDashboard:true,viewComponents:true,viewStock:true,editComponents:true,deleteComponents:false,adjustStock:true,
    viewCategories:true,manageCategories:false,deleteCategories:false,
    viewLocations:true,manageLocations:false,deleteLocations:false,
    viewProjects:true,manageProjects:true,deleteProjects:false,manageBom:true,consumeBom:false,viewProjectBom:true,viewProjectFiles:true,viewProjectProgress:true,accountType:"member",
    viewLibrary:true,uploadFiles:true,deleteFiles:false,viewCount:true,performCount:true,viewHistory:true,
    viewData:false,backupData:false,viewSettings:false,manageSettings:false
  };
  const CLIENT_PERMISSION_DEFAULTS={...MEMBER_PERMISSION_DEFAULTS,accountType:"client",viewDashboard:true,viewComponents:false,viewStock:false,editComponents:false,deleteComponents:false,adjustStock:false,viewCategories:false,viewProjects:true,manageProjects:false,deleteProjects:false,manageBom:false,consumeBom:false,viewProjectBom:false,viewProjectFiles:true,viewProjectProgress:true,viewLibrary:false,uploadFiles:false,deleteFiles:false,viewCount:false,performCount:false,viewHistory:false,viewData:false,backupData:false,viewSettings:false,manageSettings:false};
  const PAGE_PERMISSION={dashboard:"viewDashboard",components:"viewComponents",categories:"viewCategories",projects:"viewProjects",library:"viewLibrary",count:"viewCount",history:"viewHistory",data:"viewData",settings:"viewSettings",users:"manageUsers"};
  const ACTION_PERMISSION={
    "add-component":"editComponents","edit-component":"editComponents","save-component":"editComponents","ai-import-components":"editComponents","analyze-ai-import":"editComponents","confirm-ai-import":"editComponents","choose-ai-datasheet":"editComponents","favorite":"editComponents","clear-component-field":"deleteFiles","remove-component-image":"deleteFiles",
    "delete-component":"deleteComponents","confirm-delete-component":"deleteComponents","bulk-delete-components":"deleteComponents",
    "adjust":"adjustStock","save-adjustment":"adjustStock","quick-adjust":"adjustStock","commit-quick-adjust":"adjustStock","reverse-adjustment":"adjustStock",
    "add-category":"manageCategories","edit-category":"manageCategories","save-category":"manageCategories","delete-category":"deleteCategories","confirm-delete-category":"deleteCategories",
    "add-location":"manageLocations","edit-location":"manageLocations","save-location":"manageLocations","delete-location":"deleteLocations","confirm-delete-location":"deleteLocations",
    "add-project":"manageProjects","edit-project":"manageProjects","save-project":"manageProjects","delete-project":"deleteProjects","confirm-delete-project":"deleteProjects",
    "add-bom":"manageBom","save-bom":"manageBom","remove-bom":"manageBom","consume-bom":"consumeBom","confirm-consume":"consumeBom",
    "apply-count":"performCount","backup":"backupData","restore":"manageData","migrate-legacy-files":"manageData","save-settings":"manageSettings",
    "create-user":"manageUsers","reload-admin-data":"manageUsers","toggle-user":"manageUsers","reset-user-password":"manageUsers","save-user-reset":"manageUsers","delete-user":"manageUsers","revoke-session":"manageUsers","edit-user-permissions":"manageUsers","configure-new-user-permissions":"manageUsers","save-user-permissions":"manageUsers"
  };
  function can(permission){return currentUser?.role==="admin"||currentUser?.permissions?.[permission]===true;}
  function isClient(){return currentUser?.permissions?.accountType==="client";}
  function canPage(p){if(p==="users")return currentUser?.role==="admin";if(p==="locations")return false;if(isClient()&&!["projects","components","dashboard"].includes(p))return false;return can(PAGE_PERMISSION[p]||"viewDashboard");}
  function applyPermissionVisibility(){
    $$(".nav-link[data-page]").forEach(el=>{el.hidden=!canPage(el.dataset.page);});
    $$("[data-action]").forEach(el=>{const key=ACTION_PERMISSION[el.dataset.action];if(key&&!can(key))el.hidden=true;});
    if(!can("performCount"))$$("#mainContent .count-input").forEach(el=>el.disabled=true);
    if(!can("manageSettings"))["workspaceName","lowStockDefault","publicBaseUrl","portfolioEnabled","portfolioName","portfolioRole","portfolioLocation","portfolioEmail","portfolioAvatarUrl","portfolioHeroImageUrl","portfolioHeadline","portfolioIntro","portfolioAboutTitle","portfolioAbout","portfolioSkills","portfolioHighlights","portfolioExperience","portfolioEducation","portfolioCertifications","portfolioContactUrl","portfolioGithubUrl","portfolioLinkedinUrl","portfolioResumeUrl","portfolioCtaTitle","portfolioCtaText"].forEach(id=>{const el=$("#"+id);if(el)el.disabled=true;});
    if(!can("uploadFiles"))$$("#componentForm input[type=file]").forEach(el=>el.disabled=true);
    if(!can("deleteFiles"))$$("#componentForm [data-action='clear-component-field'],#componentForm [data-action='remove-component-image']").forEach(el=>el.hidden=true);
  }

  function applyUiPrefs(){
    uiPrefs.zoom=Math.max(85,Math.min(125,Number(uiPrefs.zoom)||100));
    uiPrefs.fontSize=Math.max(110,Math.min(150,Number(uiPrefs.fontSize)||140));
    if(!["be","inter","roboto","plex"].includes(uiPrefs.fontFamily))uiPrefs.fontFamily="be";
    uiPrefs.sidebar=Math.max(210,Math.min(360,Number(uiPrefs.sidebar)||254));
    uiPrefs.content=Math.max(1100,Math.min(2000,Number(uiPrefs.content)||1550));
    if(!["compact","normal","comfortable"].includes(uiPrefs.density))uiPrefs.density="normal";
    const root=document.documentElement;
    const fontFamilies={be:'"Be Vietnam Pro", Inter, system-ui, sans-serif',inter:'Inter, system-ui, sans-serif',roboto:'Roboto, Arial, sans-serif',plex:'"IBM Plex Sans", Inter, sans-serif'};
    root.style.setProperty("--ui-zoom",String(uiPrefs.zoom/100));
    root.style.setProperty("--font-scale",String(uiPrefs.fontSize/100));
    root.style.setProperty("--font-family-ui",fontFamilies[uiPrefs.fontFamily]);
    root.style.setProperty("--sidebar",uiPrefs.sidebar+"px");
    root.style.setProperty("--content-max",uiPrefs.content+"px");
    root.dataset.density=uiPrefs.density;
  }
  function saveUiPrefs(){applyUiPrefs();localStorage.setItem(UI_PREF_KEY,JSON.stringify(uiPrefs));}
  applyUiPrefs();

  function category(id){return db.categories.find(x=>x.id===id)||{name:"Chưa phân loại",icon:"ti-box",color:"#8b95a7",specFields:[]};}
  function component(id){return db.components.find(x=>x.id===id);}
  function project(id){return db.projects.find(x=>x.id===id);}
  function loc(id){return db.locations.find(x=>x.id===id);}
  function locPath(id){let a=[],x=loc(id),n=0;while(x&&n++<12){a.unshift(x.name);x=loc(x.parentId);}return a.join(" / ")||"Chưa xác định";}
  function stockRows(id){return db.stock.filter(x=>x.componentId===id);}
  function qty(id){return stockRows(id).reduce((s,x)=>s+Number(x.quantity||0),0);}
  function low(c){return qty(c.id)<=Number(c.minQty??db.settings.lowStockDefault??3);}
  function activeComponents(){return db.components.filter(c=>!c.archived);}
  function safeGitHubBomUrl(value){try{const u=new URL(String(value||""));if(u.protocol!=="https:"||u.username||u.password)return "";return u.href;}catch(e){return "";}}
  function icon(name="ti-box"){return `<i class="ti ${name}"></i>`;}
  function writable(){return window.ThienStore.isWritable();}
  function updateBrand(){
    const name=String(db?.settings?.workspaceName||"THIÊN ENGINEERING HUB");
    const brand=$("#brandName"),footer=$("#footerBrand");
    if(brand)brand.textContent=name;
    if(footer)footer.innerHTML=esc(name)+" <b>·</b> Project Workspace";
    document.title=name;
  }
  function updateModeUI(){
    const label=$("#storageMode"),sub=$("#storageSub"),dot=$("#storageDot");
    if(mode==="cloud"){label.textContent="Cloud database";sub.textContent=currentUser?`${currentUser.username} · ${currentUser.role==="admin"?"Quản trị viên":isClient()?"Khách hàng":"Thành viên"}`:"Đã xác thực";dot.classList.add("ok");}
    else{label.textContent="Chưa xác thực";sub.textContent="Đăng nhập để truy cập";dot.classList.remove("ok");}
    const navUsers=$("#navUsers");if(navUsers)navUsers.hidden=currentUser?.role!=="admin";
    if(currentUser){$("#profileName").textContent=currentUser.username;$("#profileRole").textContent=currentUser.role==="admin"?"Quản trị viên · Toàn quyền":isClient()?"Khách hàng · Dự án được chia sẻ":"Thành viên · Phân quyền riêng";$("#profileAvatar").textContent=currentUser.username.slice(0,1).toUpperCase();}
    $("#navCount").textContent=activeComponents().length;
    $$(".nav-link[data-page]").forEach(el=>{el.hidden=!canPage(el.dataset.page);});
  }
  function toast(title,message="",type="success"){
    const el=document.createElement("div");el.className="toast";
    el.innerHTML=`${icon(type==="error"?"ti-alert-circle":type==="info"?"ti-info-circle":"ti-circle-check-filled")}<div><strong>${esc(title)}</strong><span>${esc(message)}</span></div>`;
    if(type==="error")el.querySelector("i").style.color="var(--red)";
    $("#toastStack").appendChild(el);setTimeout(()=>{el.style.opacity="0";el.style.transform="translateX(12px)";setTimeout(()=>el.remove(),250)},3400);
  }
  async function persist(message="Đã lưu dữ liệu"){
    if(!writable()){toast("Phiên đăng nhập không hợp lệ","Đăng nhập lại để tiếp tục thao tác.","error");return false;}
    try{await window.ThienStore.save(db);updateModeUI();toast(message,"Đã đồng bộ dữ liệu lên cơ sở dữ liệu bảo mật.");return true;}
    catch(e){if(e.code==="CONFLICT"||e.status===409){try{const fresh=await window.ThienStore.refresh();db=fresh.data;mode=fresh.mode;render();}catch(x){}toast("Dữ liệu vừa thay đổi ở thiết bị khác","Đã tải phiên bản mới nhất để tránh ghi đè. Hãy thực hiện lại thao tác vừa làm.","error");return false;}toast("Không thể lưu dữ liệu",e.message||"Kiểm tra kết nối.","error");return false;}
  }
  function setPage(p){
    if(!canPage(p)){toast("Chưa được cấp quyền","Tài khoản này không được phép xem khu vực đó.","error");return;}
    page=p;selected.clear();
    const names={dashboard:"Tổng quan",components:"Kho linh kiện",categories:"Danh mục",projects:"Dự án",library:"Engineering Library",count:"Kiểm kê",history:"Lịch sử điều chỉnh",data:"Dữ liệu & đồng bộ",settings:"Cài đặt",users:"Tài khoản & thiết bị"};
    $$(".nav-link[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===p));
    $("#breadcrumbCurrent").textContent=names[p]||"Tổng quan";
    render();closeSidebar();if(p==="users")loadAdminData();
  }
  function header(eyebrow,title,subtitle,actions=""){
    return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1 class="page-title">${title}</h1><p class="page-subtitle">${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`;
  }
  function btn(label,ico,action,primary=false,cls=""){return `<button class="btn ${primary?"btn-primary":""} ${cls}" data-action="${action}">${icon(ico)}${label}</button>`;}
  function requireWrite(){if(!writable()){toast("Chế độ chỉ đọc","Phiên đăng nhập hoặc kết nối dữ liệu không hợp lệ. Hãy đăng nhập lại rồi tải lại dữ liệu.","error");return false;}return true;}
  function status(c){if(qty(c.id)===0)return `<span class="tag tag-red">Hết hàng</span>`;if(low(c))return `<span class="tag tag-orange">Sắp hết</span>`;return `<span class="tag tag-green">Còn hàng</span>`;}
  function stat(label,value,foot,ico,color){return `<div class="card stat-card"><div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${color}">${icon(ico)}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`;}
  function activity(a){
    const c=component(a.componentId),transfer=a.type==="transfer",delta=Number(a.change||0),plus=delta>0;
    const col=transfer?"var(--primary)":plus?"var(--green)":delta<0?"var(--red)":"var(--primary)";
    const ico=transfer?"ti-arrows-exchange":plus?"ti-plus":delta<0?"ti-minus":"ti-equal";
    const detail=transfer?`${esc(a.fromLocationPathSnapshot||locPath(a.fromLocationId))} → ${esc(a.toLocationPathSnapshot||locPath(a.toLocationId))} · ${fmt(a.transferQty)} ${c?.unit||a.componentUnit||""}`:`${fmt(a.before)} → ${fmt(a.after)} · ${esc(a.reason||"Điều chỉnh")}`;
    return `<div class="activity-item"><div class="activity-icon" style="background:${transfer?"var(--primarySoft)":plus?"var(--greenSoft)":delta<0?"var(--redSoft)":"var(--primarySoft)"};color:${col}">${icon(ico)}</div><div class="activity-copy"><strong>${esc(c?.name||a.componentName||"Linh kiện đã lưu trữ")}</strong><span>${detail}${a.note?" · "+esc(a.note):""}</span></div><div class="activity-meta" style="color:${col}">${transfer?"CHUYỂN":(delta>0?"+":"")+fmt(delta)}<small>${date(a.createdAt,true)}</small></div></div>`;
  }
  function renderDashboard(){
    if(isClient())return renderProjects();
    const active=db.projects.filter(p=>p.status==="Đang thực hiện"),done=db.projects.filter(p=>p.status==="Hoàn thành");
    const recent=[...db.adjustments].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,4);
    const featured=[...db.projects].sort((a,b)=>new Date(b.updatedAt||b.createdAt||0)-new Date(a.updatedAt||a.createdAt||0)).slice(0,3);
    const avg=active.length?Math.round(active.reduce((n,p)=>n+Number(p.progress||0),0)/active.length):0;
    return `${header("PROJECT OVERVIEW","Workspace dự án","Theo dõi tiến độ thiết kế, BOM, tài liệu và kho linh kiện trong cùng một không gian.",btn("Tạo dự án mới","ti-plus","add-project",true)+btn("Mở kho linh kiện","ti-cpu","goto-components"))}
      <div class="stats-grid">
        ${stat("Tổng dự án",fmt(db.projects.length),"Dự án trong workspace","ti-folders","blue")}
        ${stat("Đang thực hiện",fmt(active.length),"Dự án chưa hoàn thành","ti-activity","cyan")}
        ${stat("Tiến độ trung bình",avg+"%","Trên các dự án đang chạy","ti-chart-donut","green")}
        ${stat("Đã hoàn thành",fmt(done.length),"Dự án đã kết thúc","ti-circle-check","orange")}
      </div>
      <div class="dashboard-grid project-dashboard-grid">
        <div class="card"><div class="card-head"><div><h2 class="card-title">Dự án gần đây</h2><div class="card-subtitle">Tiến độ và trạng thái các dự án đang triển khai</div></div><button class="btn btn-sm" data-page="projects">Xem tất cả ${icon("ti-arrow-right")}</button></div><div class="project-mini-list">${featured.map(p=>`<div class="project-mini-row"><div class="project-v4-icon">${icon("ti-cpu")}</div><div class="project-mini-copy"><strong>${esc(p.name)}</strong><span>${esc(p.status||"Đang thực hiện")}</span><div class="project-progress-track"><span style="width:${Math.max(0,Math.min(100,Number(p.progress||0)))}%"></span></div></div><b>${Number(p.progress||0)}%</b></div>`).join("")||`<div class="empty-state"><strong>Chưa có dự án</strong><span>Tạo dự án để bắt đầu theo dõi công việc.</span></div>`}</div></div>
        <div class="card"><div class="card-head"><div><h2 class="card-title">Tình trạng kho linh kiện</h2><div class="card-subtitle">Tổng quan tồn kho nội bộ</div></div></div><div class="card-body"><div class="inventory-quick-stats"><div><strong>${fmt(activeComponents().length)}</strong><span>Loại linh kiện</span></div><div><strong>${fmt(activeComponents().reduce((n,c)=>n+qty(c.id),0))}</strong><span>Tổng số lượng</span></div><div><strong>${fmt(activeComponents().filter(low).length)}</strong><span>Sắp hết hàng</span></div></div><button class="btn btn-soft" data-action="goto-components">${icon("ti-cpu")} Mở kho linh kiện</button></div></div>
      </div>
      <div class="card dashboard-activity-card"><div class="card-head"><div><h2 class="card-title">Hoạt động kho gần đây</h2><div class="card-subtitle">Nhật ký điều chỉnh số lượng</div></div><button class="btn btn-sm" data-page="history">Lịch sử ${icon("ti-arrow-right")}</button></div><div class="activity-list">${recent.map(activity).join("")||`<div class="empty-state">Chưa có hoạt động mới.</div>`}</div></div>`;
  }
  function normalizeInventorySearch(value){
    return String(value??"").normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase("vi").replace(/đ/g,"d").trim();
  }
  function matches(c){
    if(!c||typeof c!=="object")return false;
    if(categoryFilter!=="all"&&String(c.categoryId||"")!==String(categoryFilter))return false;
    if(locationFilter!=="all"&&!stockRows(c.id).some(row=>String(row.locationId)===String(locationFilter)))return false;
    if(stockFilter==="favorite"&&!c.favorite)return false;
    if(stockFilter==="active"&&c.archived)return false;
    if(stockFilter==="archived"&&!c.archived)return false;
    const total=qty(c.id),minimum=Math.max(0,Number(c.minQty??db.settings.lowStockDefault??3));
    if(stockFilter==="low"&&(total<=0||total>minimum))return false;
    if(stockFilter==="out"&&total>0)return false;
    if(stockFilter==="available"&&total<=minimum)return false;
    const query=normalizeInventorySearch(search);
    if(!query)return true;
    const specs=Object.entries(c.specs&&typeof c.specs==="object"?c.specs:{}).flat();
    const searchable=[
      c.code,c.name,c.value,c.package,c.manufacturer,c.mpn,c.unit,c.notes,
      category(c.categoryId).name,...specs,...(Array.isArray(c.alternatives)?c.alternatives:[]),
      c.datasheet,c.footprint,c.symbol,c.model3d,...(Array.isArray(c.images)?c.images:[])
    ].map(normalizeInventorySearch).join(" ");
    return searchable.includes(query);
  }
  function renderComponentRow(c){
    const cat=category(c.categoryId),stock=can("viewStock");
    return `<tr data-view="${c.id}"><td><input class="table-check" type="checkbox" data-select="${c.id}" ${selected.has(c.id)?"checked":""}></td><td><div class="part-cell"><div class="part-avatar">${icon(cat.icon)}</div><div><div class="part-name">${esc(c.name)}</div><div class="part-code">${esc(c.code)} · ${esc(c.mpn||"No MPN")}</div></div></div></td><td><span class="tag tag-blue">${esc(cat.name)}</span></td><td>${esc(c.value||"—")}</td><td>${esc(c.package||"—")}</td>${stock?`<td class="qty-cell ${low(c)?"low":""}">${can("adjustStock")?`<div class="qty-stepper"><button type="button" title="Giảm 1" data-action="quick-adjust" data-id="${c.id}" data-delta="-1">−</button><strong>${fmt(qty(c.id))}</strong><button type="button" title="Tăng 1" data-action="quick-adjust" data-id="${c.id}" data-delta="1">+</button></div>`:`${fmt(qty(c.id))}`} <span class="qty-unit">${esc(c.unit)}</span></td><td>${c.archived?'<span class="tag tag-gray">Đã lưu trữ</span>':status(c)}</td><td><span class="helper">${stockRows(c.id).length} vị trí</span></td>`:""}<td><div class="row-actions"><button class="row-action" title="Chi tiết" data-action="view-component" data-id="${c.id}">${icon("ti-eye")}</button>${can("editComponents")?`<button class="row-action" title="Sửa" data-action="edit-component" data-id="${c.id}">${icon("ti-pencil")}</button>`:""}${can("deleteComponents")?`<button class="row-action danger-action" title="Xóa linh kiện" data-action="delete-component" data-id="${c.id}">${icon("ti-trash")}</button>`:""}</div></td></tr>`;
  }
  function renderComponentCard(c){
    const cat=category(c.categoryId),stock=can("viewStock");
    return `<div class="card component-card" data-view="${c.id}"><div class="component-card-head"><div class="part-avatar">${icon(cat.icon)}</div><div class="row-actions">${can("editComponents")?`<button class="row-action ${c.favorite?"favorite":""}" title="Yêu thích" data-action="favorite" data-id="${c.id}">${icon(c.favorite?"ti-star-filled":"ti-star")}</button>`:""}${can("deleteComponents")?`<button class="row-action danger-action" title="Xóa linh kiện" data-action="delete-component" data-id="${c.id}">${icon("ti-trash")}</button>`:""}</div></div><h3>${esc(c.name)}</h3><p>${esc(c.code)} · ${esc(c.package||"")}</p>${stock?`<div style="margin-top:9px">${c.archived?'<span class="tag tag-gray">Đã lưu trữ</span>':status(c)}</div>`:""}<div class="component-card-bottom">${stock?`<div>${can("adjustStock")?`<div class="qty-stepper"><button type="button" title="Giảm 1" data-action="quick-adjust" data-id="${c.id}" data-delta="-1">−</button><strong>${fmt(qty(c.id))}</strong><button type="button" title="Tăng 1" data-action="quick-adjust" data-id="${c.id}" data-delta="1">+</button></div>`:`<strong>${fmt(qty(c.id))}</strong>`}<span class="helper">${esc(c.unit)}</span></div>`:""}<span class="tag tag-gray">${esc(cat.name)}</span></div></div>`;
  }
  function renderComponents(){
    const items=db.components.filter(matches);
    const showStock=can("viewStock"),columnCount=showStock?9:6;
    const actionButtons=(can("editComponents")?btn("Thêm linh kiện","ti-plus","add-component",false)+(currentUser?.role==="admin"?btn("Nhập bằng AI","ti-sparkles","ai-import-components",true):""):"")+(showStock?btn("Quét QR","ti-scan","scan"):"")+`<div class="pill-tabs"><button class="${viewMode==="table"?"active":""}" data-action="view-table">${icon("ti-list")}</button><button class="${viewMode==="grid"?"active":""}" data-action="view-grid">${icon("ti-layout-grid")}</button></div>`;
    const toolbar=`<div class="table-toolbar inventory-toolbar"><div class="toolbar-left"><label class="search-field">${icon("ti-search")}<input id="componentSearch" value="${esc(search)}" placeholder="Tên, mã, MPN, thông số..."></label></div><div class="toolbar-right"><select class="select-field" id="categoryFilter"><option value="all">Tất cả danh mục</option>${db.categories.map(c=>`<option value="${esc(c.id)}" ${categoryFilter===c.id?"selected":""}>${esc(c.name)}</option>`).join("")}</select><select class="select-field" id="locationFilter"><option value="all">Mọi vị trí</option>${db.locations.map(l=>`<option value="${esc(l.id)}" ${locationFilter===l.id?"selected":""}>${esc(locPath(l.id))}</option>`).join("")}</select><select class="select-field" id="stockFilter"><option value="all">Mọi trạng thái</option><option value="low" ${stockFilter==="low"?"selected":""}>Sắp hết</option><option value="out" ${stockFilter==="out"?"selected":""}>Hết hàng</option><option value="available" ${stockFilter==="available"?"selected":""}>Còn đủ</option><option value="favorite" ${stockFilter==="favorite"?"selected":""}>Yêu thích</option><option value="active" ${stockFilter==="active"?"selected":""}>Đang quản lý</option><option value="archived" ${stockFilter==="archived"?"selected":""}>Đã lưu trữ</option></select></div></div>`;
    const body=viewMode==="table"?`<div class="table-scroll"><table class="data-table"><thead><tr><th><input type="checkbox" id="selectAll" class="table-check"></th><th>Linh kiện / mã nội bộ</th><th>Danh mục</th><th>Giá trị</th><th>Package</th>${showStock?"<th>Tổng số lượng</th><th>Trạng thái</th><th>Vị trí</th>":""}<th></th></tr></thead><tbody>${items.map(renderComponentRow).join("")||`<tr><td colspan="${columnCount}"><div class="empty-state"><i class="ti ti-search"></i><strong>Không tìm thấy linh kiện</strong><span>Thử thay đổi bộ lọc hoặc từ khóa.</span></div></td></tr>`}</tbody></table></div>`:`<div class="card-body"><div class="grid-view">${items.map(renderComponentCard).join("")||`<div class="empty-state"><strong>Không tìm thấy linh kiện</strong></div>`}</div></div>`;
    return `${header("INVENTORY","Kho linh kiện","Tìm kiếm theo mã, MPN, thông số; quản lý số lượng tại nhiều vị trí.",actionButtons)}
      <div class="card table-card inventory-table-card"><div class="card-head"><div><h2 class="card-title">Danh sách linh kiện</h2><div class="card-subtitle">${items.length} kết quả · ${activeComponents().length} đang quản lý · ${db.components.length} tổng cộng</div></div>${selected.size?`<div class="quick-actions"><span class="tag tag-blue">${selected.size} đã chọn</span><button class="btn btn-sm btn-danger" data-action="bulk-delete-components">${icon("ti-trash")} Xóa đã chọn</button></div>`:`<span class="tag tag-gray">${writable()?"Cloud · đã đăng nhập":"Chưa đăng nhập"}</span>`}</div>${toolbar}${body}<div class="table-footer"><span>Hiển thị ${items.length} / ${db.components.length} linh kiện</span><span>Nhấn dòng để xem chi tiết · ⭐ để ghim yêu thích</span></div></div>`;
  }
  function renderCategories(){
    return `${header("ORGANIZATION","Danh mục linh kiện","Mỗi danh mục có bộ thông số kỹ thuật riêng, có thể tùy chỉnh.",writable()?btn("Thêm danh mục","ti-plus","add-category",true):"")}
      <div class="cards-grid">${db.categories.map(c=>{const items=activeComponents().filter(x=>x.categoryId===c.id);return `<div class="card category-card"><div class="category-card-top"><div class="category-symbol" style="background:${c.color}20;color:${c.color}">${icon(c.icon||"ti-box")}</div>${writable()?`<div class="row-actions"><button class="row-action" title="Sửa danh mục" data-action="edit-category" data-id="${c.id}">${icon("ti-pencil")}</button><button class="row-action danger-action" title="Xóa danh mục" data-action="delete-category" data-id="${c.id}">${icon("ti-trash")}</button></div>`:""}</div><h3>${esc(c.name)}</h3><p>${esc(c.description||"")}</p><div class="category-card-bottom"><span>${items.length} SKU · ${(c.specFields||[]).length} trường kỹ thuật</span><strong style="color:${c.color}">${fmt(items.reduce((s,x)=>s+qty(x.id),0))} đơn vị</strong></div></div>`}).join("")}</div>`;
  }
  function renderLocations(){
    const roots=db.locations.filter(x=>!x.parentId);
    const countDirect=id=>db.stock.filter(s=>s.locationId===id&&s.quantity>0).length;
    const node=(l,child=false)=>`<div class="location-node ${child?"child":""}">${icon(l.kind==="Tủ"?"ti-archive":l.kind==="Ngăn"?"ti-layout-grid":l.kind==="Khay"?"ti-grid-dots":"ti-box")}<strong>${esc(l.name)}</strong><span>${countDirect(l.id)} dòng tồn kho · ${fmt(db.stock.filter(s=>s.locationId===l.id).reduce((n,s)=>n+s.quantity,0))} đơn vị</span>${writable()?`<div class="row-actions"><button class="row-action" title="Sửa vị trí" data-action="edit-location" data-id="${l.id}">${icon("ti-pencil")}</button><button class="row-action danger-action" title="Xóa vị trí" data-action="delete-location" data-id="${l.id}">${icon("ti-trash")}</button></div>`:""}</div>`;
    const tree=roots.map(r=>`${node(r)}${db.locations.filter(x=>x.parentId===r.id).map(ch=>`${node(ch,true)}${db.locations.filter(x=>x.parentId===ch.id).map(gr=>node(gr,true)).join("")}`).join("")}`).join("");
    return `${header("STORAGE","Vị trí lưu trữ","Một linh kiện có thể nằm ở nhiều tủ, hộp và khay; số lượng được cộng tự động.",writable()?btn("Thêm vị trí","ti-plus","add-location",true):"")}
      <div class="dashboard-grid"><div class="card"><div class="card-head"><div><h2 class="card-title">Sơ đồ kho</h2><div class="card-subtitle">Cấu trúc vị trí phân cấp</div></div><span class="tag tag-blue">${db.locations.length} vị trí</span></div><div class="card-body"><div class="location-tree">${tree||`<div class="empty-state">Chưa có vị trí lưu trữ</div>`}</div></div></div>
      <div class="card"><div class="card-head"><div><h2 class="card-title">Phân bố tồn kho</h2><div class="card-subtitle">Tổng số lượng theo vị trí</div></div></div><div class="card-body"><div class="category-list">${db.locations.filter(l=>db.stock.some(s=>s.locationId===l.id&&s.quantity>0)).map(l=>`<div><div class="category-row"><span class="category-color" style="background:var(--primary)"></span><span class="category-name">${esc(locPath(l.id))}</span><span class="category-count">${fmt(db.stock.filter(s=>s.locationId===l.id).reduce((n,s)=>n+s.quantity,0))}</span></div></div>`).join("")}</div></div></div></div>`;
  }
  function renderProjects(){
    const client=isClient();
    const cards=db.projects.map(p=>{
      const items=db.bom.filter(x=>x.projectId===p.id),bomLink=String(p.bomUrl||"");
      const links=(p.links||[]).filter(x=>!client||x.visibility==="public");
      return `<article class="card project-v4-card">
        <div class="project-v4-top"><div class="project-v4-icon">${icon("ti-cpu")}</div><span class="project-status ${p.status==="Hoàn thành"?"done":p.status==="Tạm dừng"?"paused":"active"}">${esc(p.status||"Đang thực hiện")}</span></div>
        <div class="project-v4-body"><div class="eyebrow">ENGINEERING PROJECT</div><h2>${esc(p.name)}</h2><p>${esc(p.description||"Chưa có mô tả dự án.")}</p>
          ${can("viewProjectProgress")?`<div class="project-progress"><div class="project-progress-label"><span>Tiến độ</span><strong>${Number(p.progress||0)}%</strong></div><div class="project-progress-track"><span style="width:${Math.max(0,Math.min(100,Number(p.progress||0)))}%"></span></div></div>`:""}
          <div class="project-v4-meta"><span>${icon("ti-paperclip")} ${links.length} tài liệu chia sẻ</span>${!client&&can("viewProjectBom")? `<span>${icon("ti-list-check")} ${items.length} dòng BOM</span>`:""}</div>
        </div>
        <div class="project-v4-actions"><button class="btn btn-primary" data-action="project-details" data-id="${p.id}">${icon("ti-eye")} ${client?"Xem dự án":"Chi tiết dự án"}</button>
        ${!client&&can("manageProjects")?`<button class="btn" data-action="edit-project" data-id="${p.id}">${icon("ti-pencil")} Sửa</button>`:""}
        ${!client&&can("deleteProjects")?`<button class="btn btn-danger" data-action="delete-project" data-id="${p.id}">${icon("ti-trash")}</button>`:""}
        ${!client&&bomLink?`<a class="btn" href="${esc(bomLink)}" target="_blank" rel="noopener noreferrer">${icon("ti-brand-github")} BOM</a>`:""}</div>
      </article>`;
    }).join("");
    return `${header("PROJECT WORKSPACE",client?"Dự án được chia sẻ":"Dự án & sản phẩm kỹ thuật",client?"Các dự án mà quản trị viên đã cấp quyền truy cập.":"Theo dõi dự án đang thực hiện, tiến độ, BOM và tài liệu liên quan.",!client&&can("manageProjects")?btn("Tạo dự án mới","ti-plus","add-project",true):"")}
      <div class="project-v4-toolbar"><div><strong>${cards?db.projects.length:0} dự án</strong><span>${client?"Tài liệu chỉ hiện khi được chia sẻ riêng.":"Mỗi tài liệu có thể đặt quyền Nội bộ hoặc Chia sẻ khách hàng."}</span></div><div class="project-v4-filter"><span>${icon("ti-shield-check")} ${client?"Client view":"Access controlled"}</span></div></div>
      <div class="project-v4-grid">${cards||`<div class="empty-state"><strong>Chưa có dự án được hiển thị</strong><span>${client?"Liên hệ quản trị viên để được cấp quyền xem dự án.":"Tạo dự án đầu tiên để bắt đầu workspace."}</span></div>`}</div>`;
  }
  function openProjectDetails(id){
    const p=project(id);if(!p)return;
    const links=(p.links||[]).filter(x=>!isClient()||x.visibility==="public");
    const bomLink=p.shareBom||!isClient()?String(p.bomUrl||""):"";
    const body=`<div class="project-detail-banner"><div class="project-v4-icon">${icon("ti-folders")}</div><div><span class="eyebrow">PROJECT OVERVIEW</span><h2>${esc(p.name)}</h2><p>${esc(p.description||"")}</p></div></div>
      ${can("viewProjectProgress")||!isClient()?`<div class="project-progress"><div class="project-progress-label"><span>Tiến độ thực hiện</span><strong>${Number(p.progress||0)}%</strong></div><div class="project-progress-track"><span style="width:${Math.max(0,Math.min(100,Number(p.progress||0)))}%"></span></div></div>`:""}
      <h3 class="section-title">Tài liệu & liên kết</h3><div class="project-link-list">${links.map(x=>`<a class="project-link-item" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><span class="project-link-icon">${icon("ti-file-link")}</span><span><strong>${esc(x.label)}</strong><small>${esc(x.type||"Tài liệu")}</small></span><span class="project-link-open">${icon("ti-external-link")}</span></a>`).join("")||`<div class="empty-state">Chưa có tài liệu được chia sẻ.</div>`}
      ${bomLink?`<a class="project-link-item" href="${esc(bomLink)}" target="_blank" rel="noopener noreferrer"><span class="project-link-icon">${icon("ti-file-spreadsheet")}</span><span><strong>BOM dự án</strong><small>Liên kết ngoài do Admin cung cấp</small></span><span class="project-link-open">${icon("ti-external-link")}</span></a>`:""}</div>
      ${can("viewProjectBom")?`<div class="project-detail-bom"><strong>BOM nội bộ</strong><span>${db.bom.filter(x=>x.projectId===id).length} dòng vật tư</span><button class="btn btn-sm" data-action="open-bom" data-id="${id}">Mở BOM nội bộ</button></div>`:""}`;
    modal("Chi tiết dự án","Chỉ hiển thị tài liệu phù hợp với quyền của tài khoản.",body,`<button class="btn" data-action="close">Đóng</button>`,true);
  }
  function renderLibrary(){
    const docs=activeComponents().filter(c=>c.datasheet||c.footprint||c.symbol||c.model3d||(c.images||[]).length);
    const groups=[["Datasheet PDF","datasheet","ti-file-type-pdf"],["Footprint PCB","footprint","ti-circuit-board"],["Schematic Symbol","symbol","ti-schema"],["3D Model","model3d","ti-cube"],["Hình ảnh","images","ti-photo"]];
    return `${header("ENGINEERING","Engineering Library","Thư viện kỹ thuật tập trung: Datasheet, Footprint, Symbol, 3D Model và hình ảnh.",writable()?btn("Thêm linh kiện","ti-plus","add-component",true):"")}
      <div class="stats-grid">${groups.map(([n,k,i])=>stat(n,fmt(docs.filter(c=>k==="images"?(c.images||[]).length:c[k]).length),"Linh kiện có tài liệu",i,"blue")).join("")}</div>
      <div class="card table-card"><div class="card-head"><div><h2 class="card-title">Tài liệu theo linh kiện</h2><div class="card-subtitle">${docs.length} linh kiện có ít nhất một tài liệu kỹ thuật</div></div></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Linh kiện</th><th>Datasheet</th><th>Footprint</th><th>Symbol</th><th>3D Model</th><th>Ảnh</th><th></th></tr></thead><tbody>${docs.map(c=>`<tr data-view="${c.id}"><td><div class="part-name">${esc(c.name)}</div><div class="part-code">${esc(c.code)}</div></td>${groups.map(([n,k])=>{const value=k==="images"?(c.images||[])[0]:c[k];return `<td>${value?`<a class="library-link" href="${esc(String(value).startsWith("r2:")?ThienStore.fileUrl(value):value)}" target="_blank" rel="noopener noreferrer">${icon("ti-external-link")} ${k==="images"?(c.images||[]).length+" link":"Mở link"}</a>`:`<span class="tag tag-gray">Chưa có</span>`}</td>`}).join("")}<td><button class="row-action" data-action="edit-component" data-id="${c.id}">${icon("ti-pencil")}</button></td></tr>`).join("")||`<tr><td colspan="7"><div class="empty-state"><strong>Chưa có tài liệu</strong><span>Thêm tài liệu trong trang chi tiết hoặc biểu mẫu linh kiện.</span></div></td></tr>`}</tbody></table></div></div>`;
  }
  function renderCount(){
    const rows=db.stock.filter(s=>s.quantity>0||component(s.componentId));
    return `${header("INVENTORY CONTROL","Kiểm kê kho","Nhập số lượng đếm thực tế theo từng vị trí. Hệ thống tự tính chênh lệch và ghi nhật ký.",writable()?btn("Áp dụng kiểm kê","ti-check","apply-count",true):"")}
      <div class="card table-card"><div class="card-head"><div><h2 class="card-title">Phiếu kiểm kê nhanh</h2><div class="card-subtitle">Chỉ những vị trí đã có dòng tồn kho được liệt kê. Có thể thêm vị trí từ trang chi tiết linh kiện.</div></div><span class="tag tag-blue">${rows.length} dòng</span></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Linh kiện</th><th>Vị trí</th><th>Số lượng hệ thống</th><th>Số lượng thực tế</th><th>Chênh lệch</th></tr></thead><tbody>${rows.map(s=>{const c=component(s.componentId);if(!c)return "";return `<tr><td><div class="part-name">${esc(c.name)}</div><div class="part-code">${esc(c.code)}</div></td><td>${esc(locPath(s.locationId))}</td><td>${fmt(s.quantity)} ${esc(c.unit)}</td><td><input class="count-input" type="number" min="0" step="1" data-count="${s.id}" value="${s.quantity}" style="width:90px;border:1px solid var(--line);border-radius:7px;padding:6px;background:var(--surface);color:var(--text)"></td><td><span class="tag tag-gray" id="diff-${s.id}">0</span></td></tr>`}).join("")||`<tr><td colspan="5"><div class="empty-state"><strong>Không có dòng tồn kho để kiểm kê</strong></div></td></tr>`}</tbody></table></div><div class="table-footer"><span>Chỉ lưu các dòng có thay đổi.</span><button class="btn btn-primary btn-sm" data-action="apply-count">${icon("ti-check")} Xác nhận kiểm kê</button></div></div>`;
  }
  function renderHistory(){
    const items=[...db.adjustments].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).filter(a=>historyFilter==="all"||a.type===historyFilter);
    return `${header("AUDIT LOG","Lịch sử điều chỉnh","Nhật ký append-only. Nếu sai dữ liệu, tạo bản ghi đảo ngược thay vì sửa lịch sử.",`<select class="select-field" id="historyFilter"><option value="all">Tất cả hoạt động</option><option value="increase" ${historyFilter==="increase"?"selected":""}>Tăng</option><option value="decrease" ${historyFilter==="decrease"?"selected":""}>Giảm</option><option value="set" ${historyFilter==="set"?"selected":""}>Đặt lại / kiểm kê</option><option value="transfer" ${historyFilter==="transfer"?"selected":""}>Chuyển vị trí</option></select>`)}
      <div class="card table-card"><div class="card-head"><div><h2 class="card-title">Audit log</h2><div class="card-subtitle">${items.length} bản ghi đã lưu</div></div><span class="tag tag-gray">Không chỉnh sửa trực tiếp</span></div><div class="history-list">${items.map(a=>{const c=component(a.componentId),transfer=a.type==="transfer",d=Number(a.change||0),positive=d>0;return `<div class="history-row"><div class="history-symbol" style="background:${transfer?"var(--primarySoft)":positive?"var(--greenSoft)":d<0?"var(--redSoft)":"var(--primarySoft)"};color:${transfer?"var(--primary)":positive?"var(--green)":d<0?"var(--red)":"var(--primary)"}">${icon(transfer?"ti-arrows-exchange":positive?"ti-trending-up":d<0?"ti-trending-down":"ti-equal")}</div><div class="history-main"><strong>${esc(c?.name||a.componentName||"Linh kiện lưu trữ")}</strong><span>${transfer?esc((a.fromLocationPathSnapshot||locPath(a.fromLocationId))+" → "+(a.toLocationPathSnapshot||locPath(a.toLocationId)))+" · "+fmt(a.transferQty):esc(a.reason||"Điều chỉnh")+" · "+esc(a.note||"")}</span></div><div class="history-delta ${transfer?"neutral":positive?"plus":d<0?"minus":"neutral"}">${transfer?"CHUYỂN":(d>0?"+":"")+fmt(d)}</div><div class="history-meta">${transfer?"":fmt(a.before)+" → "+fmt(a.after)}</div><div class="history-meta">${date(a.createdAt,true)}<br>${esc(a.user||"Quản trị viên")}</div>${writable()&&c&&!a.reversedBy?`<button class="row-action" title="Tạo bản ghi đảo ngược" data-action="reverse-adjustment" data-id="${a.id}">${icon("ti-arrow-back-up")}</button>`:`<span></span>`}</div>`}).join("")||`<div class="empty-state"><strong>Chưa có lịch sử</strong></div>`}</div></div>`;
  }
  function renderData(){
    const admin=currentUser?.role==="admin";
    return `${header("DATA & SECURITY","Dữ liệu & bảo mật","Dữ liệu nghiệp vụ lưu trong Cloudflare D1; tài liệu và file kỹ thuật được liên kết bằng URL do Admin quản lý.",btn("Tải lại dữ liệu","ti-refresh","refresh-data"))}
      <div class="stats-grid">${stat("Nguồn dữ liệu","D1","Cơ sở dữ liệu riêng","ti-database","blue")}${stat("Tài liệu","URL","GitHub · Drive · nhà sản xuất","ti-link","green")}${stat("Tài khoản",currentUser?.role==="admin"?fmt(adminData.users.length):"—","Quản lý bởi admin","ti-users","purple")}${stat("Phiên đăng nhập","30 ngày","Có thể thu hồi từ admin","ti-device-mobile","cyan")}</div>
      <div class="settings-grid">
        <div class="card settings-card"><div class="stat-icon green" style="margin-bottom:12px">${icon("ti-shield-check")}</div><h3>Kho dữ liệu riêng tư</h3><p>JSON không còn được tải trực tiếp từ repository. Mọi yêu cầu đọc/ghi dữ liệu phải có phiên đăng nhập hợp lệ. File PDF, hình ảnh, BOM và file thiết kế không được tải vào database; chỉ lưu URL.</p><span class="tag tag-green">Authenticated API</span></div>
        <div class="card settings-card"><div class="stat-icon blue" style="margin-bottom:12px">${icon("ti-file-type-json")}</div><h3>Sao lưu dữ liệu</h3><p>Tải bản backup JSON để lưu riêng trên máy chính. File backup không tự đưa lên repository.</p><button class="btn" data-action="backup">${icon("ti-download")} Tải bản sao lưu JSON</button></div>
        ${admin?`<div class="card settings-card"><div class="stat-icon purple" style="margin-bottom:12px">${icon("ti-upload")}</div><h3>Nhập backup V2</h3><p>Nhập file backup được xuất từ website V2. Dữ liệu hiện tại sẽ được thay thế.</p><button class="btn" data-action="restore">${icon("ti-upload")} Chọn file backup</button></div>
`:""}
      </div>
      <div class="card" style="padding:15px;margin-top:13px"><div class="sync-panel"><i class="ti ti-info-circle"></i><div><strong>Quy tắc bảo mật</strong><p>Repository Public chỉ chứa HTML, CSS, JavaScript và cấu hình triển khai. Không đặt JSON kho, PDF, hình ảnh riêng tư, mật khẩu, token hoặc dữ liệu tài khoản trong repository. Dữ liệu được bảo vệ bằng đăng nhập và API phía máy chủ.</p></div></div></div>`;
  }
  function renderPortfolioSettings(){
    if(currentUser?.role!=="admin")return "";
    const s=db.settings||{};
    const field=(id,label,value,placeholder="",type="text",hint="")=>`<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value||"")}" placeholder="${esc(placeholder)}">${hint?`<small class="helper">${hint}</small>`:""}</div>`;
    const area=(id,label,value,placeholder,rows=4,hint="")=>`<div class="field"><label for="${id}">${label}</label><textarea id="${id}" rows="${rows}" placeholder="${esc(placeholder)}">${esc(value||"")}</textarea>${hint?`<small class="helper">${hint}</small>`:""}</div>`;
    const projectCount=(db.projects||[]).filter(x=>x.publicVisible===true).length;
    const componentCount=(db.components||[]).filter(x=>x.publicVisible===true&&!x.archived).length;
    return `<div class="card settings-card portfolio-studio-card">
      <div class="portfolio-studio-heading"><div class="portfolio-studio-brand"><span class="portfolio-studio-icon">${icon("ti-world")}</span><div><span class="eyebrow">PERSONAL BRAND / CONTENT MANAGER</span><h3>Portfolio Studio</h3><p>Quản lý toàn bộ nội dung giới thiệu cá nhân, hình ảnh, kỹ năng và hồ sơ nghề nghiệp.</p></div></div><a class="btn btn-sm portfolio-studio-preview" href="?view=portfolio&preview=1" target="_blank" rel="noopener noreferrer">${icon("ti-eye")} Xem bản xem trước</a></div>
      <label class="permission-option portfolio-enable"><input id="portfolioEnabled" type="checkbox" ${s.portfolioEnabled===true?"checked":""}> Bật chế độ khách / Portfolio công khai</label>
      <div class="portfolio-studio-layout">
        <div class="portfolio-studio-main">
          <details class="portfolio-editor-section" open><summary><span class="portfolio-editor-number">01</span><span><strong>Hồ sơ cá nhân</strong><small>Tên, vai trò, địa điểm và hình ảnh nhận diện</small></span><i class="ti ti-chevron-down"></i></summary><div class="portfolio-editor-body">
            <div class="form-grid">${field("portfolioName","Tên hiển thị",s.portfolioName,"Ví dụ: Triệu Thiên")}${field("portfolioRole","Vai trò / chức danh",s.portfolioRole,"Electronics & Embedded Systems")}${field("portfolioLocation","Địa điểm",s.portfolioLocation,"TP. Hồ Chí Minh, Việt Nam")}${field("portfolioEmail","Email liên hệ",s.portfolioEmail,"name@example.com","email")}</div>
            <div class="form-grid">${field("portfolioAvatarUrl","Ảnh đại diện · URL HTTPS",s.portfolioAvatarUrl,"https://.../avatar.jpg","url")}${field("portfolioHeroImageUrl","Ảnh Hero · URL HTTPS",s.portfolioHeroImageUrl,"https://.../hero.jpg","url")}</div>
          </div></details>
          <details class="portfolio-editor-section" open><summary><span class="portfolio-editor-number">02</span><span><strong>Giới thiệu & định hướng</strong><small>Thông điệp chính xuất hiện ở màn hình đầu tiên</small></span><i class="ti ti-chevron-down"></i></summary><div class="portfolio-editor-body">
            ${field("portfolioHeadline","Tiêu đề chính",s.portfolioHeadline||"Electronics · Embedded Systems · Engineering","Một câu thể hiện lĩnh vực của bạn")}
            ${area("portfolioIntro","Lời giới thiệu ngắn",s.portfolioIntro,"Giới thiệu ngắn gọn về bạn và điều bạn đang xây dựng...",3,"Nên viết 2–3 câu, dễ đọc trên điện thoại.")}
            ${field("portfolioAboutTitle","Tiêu đề phần giới thiệu",s.portfolioAboutTitle||"Định hướng kỹ thuật","Ví dụ: Tôi thích biến ý tưởng thành sản phẩm")}
            ${area("portfolioAbout","Giới thiệu bản thân",s.portfolioAbout,"Hành trình học tập, lĩnh vực quan tâm, cách tiếp cận kỹ thuật và mục tiêu...",5)}
          </div></details>
          <details class="portfolio-editor-section"><summary><span class="portfolio-editor-number">03</span><span><strong>Kỹ năng & điểm nổi bật</strong><small>Các lĩnh vực chuyên môn và thành tựu có thể công khai</small></span><i class="ti ti-chevron-down"></i></summary><div class="portfolio-editor-body">
            ${area("portfolioSkills","Kỹ năng / lĩnh vực quan tâm",s.portfolioSkills,"PCB Design\nESP32 / STM32\nEmbedded Systems\nIoT / Automation",5,"Mỗi dòng một kỹ năng. Các công nghệ từ dự án công khai cũng được tự động tổng hợp.")}
            ${area("portfolioHighlights","Điểm nổi bật / thành tựu",s.portfolioHighlights,"Thiết kế và chế tạo sản phẩm...\nTham gia cuộc thi / nghiên cứu...",4,"Mỗi dòng một thành tựu hoặc hoạt động. Không nhập số liệu chưa được xác minh.")}
          </div></details>
          <details class="portfolio-editor-section"><summary><span class="portfolio-editor-number">04</span><span><strong>Kinh nghiệm & học vấn</strong><small>Dòng thời gian học tập, hoạt động và kinh nghiệm</small></span><i class="ti ti-chevron-down"></i></summary><div class="portfolio-editor-body">
            ${area("portfolioExperience","Kinh nghiệm / hoạt động",s.portfolioExperience,"Vai trò | Đơn vị | Thời gian | Mô tả\nThành viên kỹ thuật | CLB ... | 2025–2026 | ...",5,"Mỗi dòng theo mẫu: Vai trò | Đơn vị | Thời gian | Mô tả. Có thể bỏ trống phần không có.")}
            ${area("portfolioEducation","Học vấn",s.portfolioEducation,"Chuyên ngành | Trường | Thời gian | Mô tả",4,"Mỗi dòng theo mẫu: Chuyên ngành | Trường | Thời gian | Mô tả.")}
            ${area("portfolioCertifications","Chứng chỉ / giải thưởng",s.portfolioCertifications,"Tên chứng chỉ hoặc giải thưởng | Năm",4,"Mỗi dòng một chứng chỉ, giải thưởng hoặc hoạt động đã xác nhận.")}
          </div></details>
          <details class="portfolio-editor-section"><summary><span class="portfolio-editor-number">05</span><span><strong>Liên kết & lời mời kết nối</strong><small>GitHub, LinkedIn, CV và thông tin liên hệ</small></span><i class="ti ti-chevron-down"></i></summary><div class="portfolio-editor-body">
            <div class="form-grid">${field("portfolioContactUrl","Website / liên hệ",s.portfolioContactUrl,"https://...","url")}${field("portfolioGithubUrl","GitHub",s.portfolioGithubUrl,"https://github.com/...","url")}${field("portfolioLinkedinUrl","LinkedIn",s.portfolioLinkedinUrl,"https://linkedin.com/in/...","url")}${field("portfolioResumeUrl","CV / Resume",s.portfolioResumeUrl,"https://.../resume.pdf","url")}</div>
            ${field("portfolioCtaTitle","Tiêu đề khu vực liên hệ",s.portfolioCtaTitle||"Cùng tạo ra sản phẩm tiếp theo.","Tiêu đề lời mời kết nối")}
            ${area("portfolioCtaText","Lời mời kết nối",s.portfolioCtaText,"Mở lời mời trao đổi về dự án, kỹ thuật hoặc cơ hội hợp tác...",3)}
          </div></details>
        </div>
        <aside class="portfolio-studio-side"><div class="portfolio-publish-card"><span class="portfolio-publish-kicker">PUBLISH STATUS</span><h4>Trang Portfolio</h4><div class="portfolio-publish-state ${s.portfolioEnabled===true?"is-live":""}"><span></span><strong>${s.portfolioEnabled===true?"Đang công khai":"Đang ẩn với khách"}</strong></div><div class="portfolio-publish-stats"><div><strong>${projectCount}</strong><span>Dự án được bật</span></div><div><strong>${componentCount}</strong><span>Linh kiện được bật</span></div></div><p>Chỉ dữ liệu được đánh dấu công khai mới xuất hiện. Mô tả nội bộ, tồn kho, tài khoản và lịch sử không được gửi tới khách.</p><a class="btn btn-primary" href="?view=portfolio&preview=1" target="_blank" rel="noopener noreferrer">${icon("ti-external-link")} Mở bản xem trước</a></div><div class="portfolio-publish-note"><i class="ti ti-info-circle"></i><span>Ảnh và tài liệu cần dùng URL HTTPS. Quyền truy cập file vẫn do GitHub, Drive hoặc dịch vụ lưu trữ quản lý.</span></div></aside>
      </div>
    </div>`;
  }
  function renderSettings(){
    return `${header("PREFERENCES","Cài đặt","Đổi tên website, cấu hình workspace và giao diện.",writable()&&can("manageSettings")?btn("Lưu cài đặt","ti-device-floppy","save-settings",true):"")}
      <div class="settings-grid">
        <div class="card settings-card"><h3>Workspace</h3><p>Tên không gian quản lý.</p><div class="field"><label>Tên website / workspace</label><input id="workspaceName" value="${esc(db.settings.workspaceName||"THIÊN ENGINEERING HUB")}" placeholder="THIÊN ENGINEERING HUB"><span class="helper">Tên này hiển thị ở logo, tiêu đề tab và khu vực đăng nhập.</span></div></div>
        ${renderPortfolioSettings()}
        <div class="card settings-card"><h3>Cảnh báo tồn kho</h3><p>Ngưỡng mặc định nếu linh kiện chưa có ngưỡng riêng.</p><div class="field"><label>Số lượng tối thiểu</label><input id="lowStockDefault" type="number" min="0" value="${Number(db.settings.lowStockDefault??3)}"></div></div>
        <div class="card settings-card"><h3>Đường dẫn public cho QR</h3><p>Dán URL website Cloudflare Pages sau khi triển khai. QR sẽ mở đúng linh kiện trên thiết bị khác.</p><div class="field"><label>URL website</label><input id="publicBaseUrl" type="url" value="${esc(db.settings.publicBaseUrl||"")}" placeholder="https://ten-du-an.pages.dev/"></div></div>
        <div class="card settings-card"><h3>Giao diện & bố cục</h3><p>Tùy chỉnh font chữ, cỡ chữ, tỷ lệ giao diện, độ rộng thanh bên và vùng làm việc. Các thiết lập chỉ lưu trên thiết bị này.</p>
          <div class="field"><label>Font chữ</label><select id="fontFamily"><option value="be" ${uiPrefs.fontFamily==="be"?"selected":""}>Be Vietnam Pro · Khuyên dùng</option><option value="inter" ${uiPrefs.fontFamily==="inter"?"selected":""}>Inter · Hiện đại</option><option value="roboto" ${uiPrefs.fontFamily==="roboto"?"selected":""}>Roboto · Trung tính</option><option value="plex" ${uiPrefs.fontFamily==="plex"?"selected":""}>IBM Plex Sans · Kỹ thuật</option></select></div>
          <div class="field"><label>Cỡ chữ · <strong id="fontSizeValue">${uiPrefs.fontSize}%</strong></label><input id="fontSize" type="range" min="110" max="150" step="5" value="${uiPrefs.fontSize}"><span class="helper">Tăng cỡ chữ mà không phóng to biểu tượng, thẻ và khoảng cách toàn trang.</span></div>
          <div class="field"><label>Tỷ lệ giao diện tổng thể · <strong id="uiZoomValue">${uiPrefs.zoom}%</strong></label><input id="uiZoom" type="range" min="85" max="125" step="1" value="${uiPrefs.zoom}"></div>
          <div class="field"><label>Độ rộng thanh điều hướng · <strong id="sidebarWidthValue">${uiPrefs.sidebar}px</strong></label><input id="sidebarWidth" type="range" min="210" max="360" step="2" value="${uiPrefs.sidebar}"></div>
          <div class="field"><label>Độ rộng vùng làm việc · <strong id="contentWidthValue">${uiPrefs.content}px</strong></label><input id="contentWidth" type="range" min="1100" max="2000" step="25" value="${uiPrefs.content}"></div>
          <div class="field"><label>Mật độ bảng dữ liệu</label><select id="tableDensity"><option value="compact" ${uiPrefs.density==="compact"?"selected":""}>Gọn – nhiều dòng hơn</option><option value="normal" ${uiPrefs.density==="normal"?"selected":""}>Tiêu chuẩn</option><option value="comfortable" ${uiPrefs.density==="comfortable"?"selected":""}>Thoáng – dễ đọc</option></select></div>
          <div class="quick-actions"><button class="btn" data-action="theme">${icon("ti-moon")} Đổi Light / Dark</button><button class="btn" data-action="reset-layout">${icon("ti-refresh")} Khôi phục bố cục</button></div>
          <span class="helper">Mẹo: có thể kéo cạnh phải của thanh điều hướng để thay đổi độ rộng trực tiếp.</span>
        </div>
        <div class="card settings-card"><h3>PWA & Offline</h3><p>Có thể cài website lên màn hình chính. Giao diện được cache; dữ liệu kho và tài liệu cần kết nối Internet và phiên đăng nhập còn hiệu lực.</p><span class="tag tag-green">PWA enabled</span></div>
        <div class="card settings-card"><h3>Kiến trúc lưu trữ</h3><p>Cloudflare D1 lưu dữ liệu quản lý và tài khoản. Datasheet, BOM, hình ảnh và tài liệu kỹ thuật được gắn bằng URL do Admin lựa chọn; website không tải các file này vào database.</p><span class="tag tag-green">V9 · AI Component Import</span></div>
      </div>`;
  }

  const PERMISSION_GROUPS=[
    {title:"Khu vực được xem",items:[["viewDashboard","Tổng quan"],["viewComponents","Xem kho linh kiện"],["viewStock","Xem số lượng tồn kho"],["viewCategories","Danh mục"],["viewProjects","Dự án được cấp quyền"],["viewProjectBom","Xem BOM dự án"],["viewProjectFiles","Xem tài liệu được chia sẻ"],["viewProjectProgress","Xem tiến độ dự án"],["viewLibrary","Engineering Library"],["viewCount","Kiểm kê"],["viewHistory","Lịch sử điều chỉnh"],["viewData","Dữ liệu & đồng bộ"],["viewSettings","Cài đặt"]]},
    {title:"Kho linh kiện",items:[["editComponents","Thêm và chỉnh sửa linh kiện"],["deleteComponents","Xóa linh kiện"],["adjustStock","Điều chỉnh số lượng tồn kho"]]},
    {title:"Danh mục",items:[["manageCategories","Thêm / sửa danh mục"],["deleteCategories","Xóa danh mục"]]},
    {title:"Dự án & BOM",items:[["manageProjects","Thêm / sửa dự án"],["deleteProjects","Xóa dự án"],["manageBom","Thêm / xóa dòng BOM"],["consumeBom","Ghi nhận sử dụng BOM và trừ kho"]]},
    {title:"Liên kết tài liệu",items:[["uploadFiles","Thêm / sửa URL tài liệu"],["deleteFiles","Gỡ URL tài liệu"]]},
    {title:"Kiểm soát dữ liệu",items:[["performCount","Thực hiện kiểm kê"],["backupData","Tải bản sao lưu JSON"],["manageSettings","Chỉnh sửa cài đặt workspace"]]}
  ];
  function permissionEditorHtml(permissions){
    return `<div class="permission-editor">${PERMISSION_GROUPS.map(group=>`<section class="permission-group"><h3>${esc(group.title)}</h3><div class="permission-grid">${group.items.map(([key,label])=>`<label class="permission-option"><input type="checkbox" data-permission-key="${key}" ${permissions?.[key]?"checked":""}><span>${esc(label)}</span></label>`).join("")}</div></section>`).join("")}<p class="helper">Tài khoản Admin luôn có toàn quyền. Các quyền bên dưới chỉ áp dụng cho Thành viên.</p></div>`;
  }
  function openUserPermissions(id=null){
    const user=id?adminData.users.find(x=>x.id===id):null;
    const newRole=$("#createUserForm select[name=role]")?.value;const baseDefaults=!user&&newRole==="client"?CLIENT_PERMISSION_DEFAULTS:MEMBER_PERMISSION_DEFAULTS;const permissions={...baseDefaults,...(user?.permissions||pendingUserPermissions||{})};
    const body=permissionEditorHtml(permissions)+`<section class="permission-group"><h3>Loại tài khoản</h3><label class="permission-option"><input type="checkbox" id="accountTypeClient" ${permissions.accountType==="client"?"checked":""}><span>Tài khoản khách hàng (chỉ xem dự án được cấp)</span></label></section><section class="permission-group"><h3>Dự án được phép truy cập</h3><div class="project-access-grid">${db.projects.map(p=>`<label class="permission-option"><input type="checkbox" data-project-access="${p.id}" ${(user?.projectIds||pendingUserProjectIds||[]).includes(p.id)?"checked":""}><span>${esc(p.name)}</span></label>`).join("")||`<span class="helper">Chưa có dự án. Tạo dự án trước khi cấp quyền.</span>`}</div><p class="helper">Tài khoản khách chỉ nhìn thấy các dự án được chọn tại đây.</p></section>`;
    modal(user?"Phân quyền tài khoản":"Thiết lập quyền tài khoản","Bật/tắt quyền xem kho, dự án, BOM và tài liệu.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="save-user-permissions" data-id="${id||""}">${icon("ti-device-floppy")} Lưu phân quyền</button>`,true);
  }
  async function saveUserPermissions(id){
    const selectedUser=id?adminData.users.find(x=>x.id===id):null;const createRole=document.querySelector("#createUserForm select[name=role]")?.value;const base=id?MEMBER_PERMISSION_DEFAULTS:createRole==="client"?CLIENT_PERMISSION_DEFAULTS:MEMBER_PERMISSION_DEFAULTS;const permissions={...base,...(selectedUser?.permissions||pendingUserPermissions||{})};
    document.querySelectorAll("#modalRoot [data-permission-key]").forEach(el=>permissions[el.dataset.permissionKey]=el.checked);
    permissions.accountType=document.querySelector("#accountTypeClient")?.checked?"client":"member";
    const projectIds=[...document.querySelectorAll("#modalRoot [data-project-access]:checked")].map(el=>el.dataset.projectAccess);
    if(!id){pendingUserPermissions=permissions;pendingUserProjectIds=projectIds;closeModal();toast("Đã lưu cấu hình quyền tạm","Quyền sẽ được gán khi tạo tài khoản.");return;}
    try{await ThienAuth.updateUser(id,{permissions,accountType:permissions.accountType,projectIds});closeModal();toast("Đã cập nhật phân quyền","Quyền mới có hiệu lực ở các yêu cầu tiếp theo.");await loadAdminData();}catch(e){toast("Không lưu được phân quyền",e.message,"error");}
  }
  function renderUsers(){
    if(currentUser?.role!=="admin")return `${header("ACCESS","Không có quyền","Chỉ quản trị viên được quản lý tài khoản.")}`;
    return `${header("ACCESS CONTROL","Tài khoản & phân quyền","Tạo tài khoản, cấp quyền theo từng khu vực, khóa truy cập và quản lý thiết bị đã đăng nhập.")}
      <div class="card settings-card" style="margin-bottom:14px"><h3>Tạo tài khoản mới</h3><form id="createUserForm"><div class="form-grid"><div class="field"><label>Tên tài khoản</label><input name="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9_.-]+" placeholder="VD: ky_thuat_01"></div><div class="field"><label>Mật khẩu ban đầu (ít nhất 10 ký tự)</label><input name="password" type="password" required minlength="10" maxlength="128"></div><div class="field"><label>Vai trò</label><select name="role"><option value="user">Thành viên nội bộ</option><option value="client">Khách hàng – chỉ xem dự án được cấp</option><option value="admin">Quản trị viên – toàn quyền</option></select></div></div><div class="user-create-permissions"><div><strong>Quyền thành viên</strong><span class="helper">Mặc định: xem kho, thêm/sửa linh kiện, điều chỉnh tồn kho và quản lý BOM; không có quyền xóa hay quản trị.</span></div><button class="btn btn-sm" type="button" data-action="configure-new-user-permissions">${icon("ti-shield-check")} Tùy chỉnh quyền</button></div><button class="btn btn-primary" type="button" data-action="create-user">${icon("ti-user-plus")} Tạo tài khoản</button></form></div>
      <div class="card table-card"><div class="card-head"><div><h2 class="card-title">Danh sách tài khoản</h2><div class="card-subtitle">${adminData.users.length} tài khoản</div></div><button class="btn btn-sm" data-action="reload-admin-data">${icon("ti-refresh")} Làm mới</button></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Tài khoản</th><th>Vai trò / quyền</th><th>Trạng thái</th><th>Đăng nhập gần nhất</th><th>Thao tác</th></tr></thead><tbody>${adminData.users.map(u=>`<tr><td><strong>${esc(u.username)}</strong><div class="part-code">Tạo ${date(u.created_at)}</div></td><td><span class="tag ${u.role==="admin"?"tag-purple":"tag-blue"}">${u.role==="admin"?"Quản trị viên · Toàn quyền":u.permissions?.accountType==="client"?"Khách hàng · Dự án được cấp":"Thành viên · Tùy chỉnh"}</span>${u.role!=="admin"?`<div class="part-code">${Object.entries(u.permissions||{}).filter(([k,v])=>v&&k.startsWith("view")).length} khu vực được xem</div>`:""}</td><td><span class="tag ${u.active?"tag-green":"tag-red"}">${u.active?"Đang hoạt động":"Đã khóa"}</span></td><td>${date(u.last_login_at,true)}</td><td><div class="row-actions">${u.role!=="admin"?`<button class="row-action" title="Phân quyền" data-action="edit-user-permissions" data-id="${u.id}">${icon("ti-shield-check")}</button>`:""}<button class="row-action" title="Đặt lại mật khẩu" data-action="reset-user-password" data-id="${u.id}">${icon("ti-key")}</button><button class="row-action" title="${u.active?"Khóa":"Mở khóa"}" data-action="toggle-user" data-id="${u.id}" data-active="${u.active?"1":"0"}">${icon(u.active?"ti-lock":"ti-lock-open")}</button>${u.id!==currentUser.id?`<button class="row-action danger-action" title="Xóa tài khoản" data-action="delete-user" data-id="${u.id}">${icon("ti-trash")}</button>`:""}</div></td></tr>`).join("")||`<tr><td colspan="5"><div class="empty-state">Chưa có tài khoản.</div></td></tr>`}</tbody></table></div></div>
      <div class="card table-card" style="margin-top:14px"><div class="card-head"><div><h2 class="card-title">Thiết bị đang đăng nhập</h2><div class="card-subtitle">Phiên lưu tối đa 30 ngày, có thể thu hồi bất kỳ lúc nào</div></div></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Tài khoản</th><th>Thiết bị</th><th>Hoạt động gần nhất</th><th>Hết hạn</th><th></th></tr></thead><tbody>${adminData.sessions.map(s=>`<tr><td>${esc(s.username)} ${s.current?'<span class="tag tag-green">Thiết bị này</span>':""}</td><td>${esc(s.device_name||"Thiết bị")}</td><td>${date(s.last_seen_at,true)}</td><td>${date(s.expires_at,true)}</td><td>${s.current?"—":`<button class="row-action danger-action" title="Thu hồi phiên" data-action="revoke-session" data-id="${s.id}">${icon("ti-device-mobile-off")}</button>`}</td></tr>`).join("")||`<tr><td colspan="5"><div class="empty-state">Không có phiên đăng nhập khác.</div></td></tr>`}</tbody></table></div></div>`;
  }
  async function loadAdminData(){if(currentUser?.role!=="admin")return;try{const [u,s]=await Promise.all([ThienAuth.listUsers(),ThienAuth.listSessions()]);adminData={users:u.users||[],sessions:s.sessions||[]};if(page==="users")render();}catch(e){toast("Không thể tải tài khoản",e.message,"error");}}
  async function createUser(){if(!requireWrite())return;const form=$("#createUserForm");if(!form?.reportValidity())return;const fd=new FormData(form),role=fd.get("role"),accountType=role==="client"?"client":"member";try{await ThienAuth.createUser({username:fd.get("username"),password:fd.get("password"),role:role==="admin"?"admin":"user",accountType,projectIds:pendingUserProjectIds,permissions:role!=="admin"?{...(pendingUserPermissions||(role==="client"?CLIENT_PERMISSION_DEFAULTS:MEMBER_PERMISSION_DEFAULTS)),accountType}:undefined});form.reset();pendingUserPermissions={...MEMBER_PERMISSION_DEFAULTS};pendingUserProjectIds=[];toast("Đã tạo tài khoản",role==="admin"?"Tài khoản có toàn quyền quản trị.":role==="client"?"Tài khoản khách đã được gán dự án và quyền xem.":"Tài khoản thành viên đã được gán quyền.");await loadAdminData();}catch(e){toast("Không tạo được tài khoản",e.message,"error");}}
  async function toggleUser(id,active){if(!confirm(active?"Khóa tài khoản này? Các phiên đăng nhập của tài khoản sẽ bị thu hồi.":"Mở khóa tài khoản này?"))return;try{await ThienAuth.updateUser(id,{active:!active});toast("Đã cập nhật tài khoản");await loadAdminData();}catch(e){toast("Không cập nhật được",e.message,"error");}}
  function askResetUser(id){const u=adminData.users.find(x=>x.id===id);if(!u)return;const body=`<form id="resetUserForm" data-id="${id}"><div class="field"><label>Tài khoản</label><input value="${esc(u.username)}" disabled></div><div class="field"><label>Mật khẩu mới (ít nhất 10 ký tự)</label><input name="password" type="password" minlength="10" maxlength="128" required></div></form>`;modal("Đặt lại mật khẩu","Các phiên đăng nhập cũ của tài khoản này sẽ bị thu hồi.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="save-user-reset" data-id="${id}">Lưu mật khẩu mới</button>`);}
  async function saveUserReset(id){const f=$("#resetUserForm");if(!f?.reportValidity())return;try{await ThienAuth.resetUserPassword(id,new FormData(f).get("password"));closeModal();toast("Đã đặt lại mật khẩu","Người dùng cần đăng nhập lại trên các thiết bị.");await loadAdminData();}catch(e){toast("Không đặt lại được",e.message,"error");}}
  async function deleteUser(id){const u=adminData.users.find(x=>x.id===id);if(!u||!confirm(`Xóa tài khoản ${u.username}?`))return;try{await ThienAuth.deleteUser(id);toast("Đã xóa tài khoản");await loadAdminData();}catch(e){toast("Không xóa được",e.message,"error");}}
  async function revokeSession(id){if(!confirm("Thu hồi phiên đăng nhập trên thiết bị này?"))return;try{await ThienAuth.revokeSession(id);toast("Đã thu hồi phiên đăng nhập");await loadAdminData();}catch(e){toast("Không thu hồi được",e.message,"error");}}
  async function migrateLegacyFiles(){if(!requireWrite())return;try{const result=await ThienStore.migrateLegacyFiles(db);if(!result.migrated){toast("Không tìm thấy file cũ",result.missing.length?result.missing.join(", "):"Không có tài liệu dạng documents/ cần chuyển.","info");return;}db=result.data;if(await persist("Đã chuyển tài liệu lên kho riêng")){toast(`Đã chuyển ${result.migrated} file`,result.missing.length?`${result.missing.length} file không tìm thấy: ${result.missing.slice(0,3).join(", ")}`:"Tài liệu đã nằm trong R2 riêng tư.");render();}}catch(e){toast("Không chuyển được tài liệu",e.message,"error");}}

  function render(){
    updateBrand();
    const map={dashboard:renderDashboard,components:renderComponents,categories:renderCategories,projects:renderProjects,library:renderLibrary,count:renderCount,history:renderHistory,data:renderData,settings:renderSettings,users:renderUsers};
    if(isClient()&&page==="dashboard")page="projects";if(!canPage(page))page=isClient()?"projects":Object.keys(map).find(k=>canPage(k))||"";
    if(!page){$("#mainContent").innerHTML=header("ACCESS","Chưa được cấp quyền","Liên hệ quản trị viên để được cấp quyền truy cập các khu vực cần thiết.");updateModeUI();applyPermissionVisibility();return;}
    const main=$("#mainContent"),pageChanged=renderedPage!==page;
    main.innerHTML=(map[page]||renderDashboard)();
    if(pageChanged&&typeof main.animate==="function"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){main.getAnimations().forEach(animation=>animation.cancel());main.animate([{opacity:0,transform:"translate3d(0,8px,0)"},{opacity:1,transform:"translate3d(0,0,0)"}],{duration:190,easing:"cubic-bezier(.2,.75,.25,1)"});}
    renderedPage=page;
    updateModeUI();applyPermissionVisibility();
  }

  function modal(title,sub,body,footer="",wide=false){
    $("#modalRoot").innerHTML=`<div class="modal-backdrop" data-backdrop><div class="tc-modal ${wide?"wide":""}" role="dialog" aria-modal="true"><div class="modal-head"><div><h2>${title}</h2><p>${sub}</p></div><button class="close-modal" data-action="close">${icon("ti-x")}</button></div><div class="modal-body">${body}</div>${footer?`<div class="modal-foot">${footer}</div>`:""}</div></div>`;
    document.body.style.overflow="hidden";applyPermissionVisibility();
  }
  function stopScanner(){if(scanner){try{scanner.stop().then(()=>scanner.clear()).catch(()=>{});}catch(e){}scanner=null;}}
  function closeModal(){stopScanner();$("#modalRoot").innerHTML="";document.body.style.overflow="";}
  function locOptions(selected=""){return db.locations.map(l=>`<option value="${l.id}" ${selected===l.id?"selected":""}>${esc(locPath(l.id))}</option>`).join("");}
  function catOptions(selected=""){return db.categories.map(c=>`<option value="${c.id}" ${selected===c.id?"selected":""}>${esc(c.name)}</option>`).join("");}
  function projectOptions(selected=""){return `<option value="">Không liên kết dự án</option>`+db.projects.map(p=>`<option value="${p.id}" ${selected===p.id?"selected":""}>${esc(p.name)}</option>`).join("");}
  function specInputs(c,existing={}){
    const cat=category(c);
    return (cat.specFields||[]).map((f,i)=>`<div class="field"><label>${esc(f)}</label><input name="spec_${i}" data-spec-name="${esc(f)}" value="${esc(existing[f]||"")}" placeholder="${esc(f)}"></div>`).join("");
  }
  function openComponentForm(id=null){
    if(!requireWrite())return;
    const c=id?component(id):null;
    const body=`<form id="componentForm" class="editor-form" data-id="${id||""}">
      <div class="editor-intro"><span class="editor-intro-icon editor-intro-chip">${icon("ti-cpu")}</span><div><small>COMPONENT LIBRARY</small><strong>${c?"Chỉnh sửa linh kiện":"Thêm linh kiện mới"}</strong><p>Thông tin kỹ thuật, vị trí lưu trữ và tài liệu được chia theo nhóm.</p></div><span class="editor-state-chip">${c?"ĐANG CHỈNH SỬA":"MÃ MỚI"}</span></div>
      <details class="editor-section" open><summary><span class="editor-section-icon">${icon("ti-id")}</span><span class="editor-section-copy"><strong>Nhận diện linh kiện</strong><small>Mã nội bộ, tên gọi, danh mục và thông số cơ bản</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        <div class="form-grid"><div class="field"><label>Mã nội bộ <b>*</b></label><input name="code" required value="${esc(c?.code||"")}" placeholder="VD: MCU-001"></div><div class="field"><label>Tên linh kiện <b>*</b></label><input name="name" required value="${esc(c?.name||"")}" placeholder="VD: ESP32-S3-WROOM-1"></div></div>
        <div class="form-grid"><div class="field"><label>Danh mục <b>*</b></label><select name="categoryId" id="componentCategory" required><option value="">Chọn danh mục</option>${catOptions(c?.categoryId||"")}</select></div><div class="field"><label>Giá trị / mô tả ngắn</label><input name="value" value="${esc(c?.value||"")}" placeholder="VD: 10kΩ ±1%, 3.3V"></div></div>
        <div class="form-grid"><div class="field"><label>Package</label><input name="package" value="${esc(c?.package||"")}" placeholder="0805, SOT-23, TO-220..."></div><div class="field"><label>Nhà sản xuất</label><input name="manufacturer" value="${esc(c?.manufacturer||"")}" placeholder="Espressif, Yageo..."></div></div>
        <div class="form-grid"><div class="field"><label>MPN</label><input name="mpn" value="${esc(c?.mpn||"")}" placeholder="Part number"></div><div class="field"><label>Đơn vị</label><input name="unit" value="${esc(c?.unit||"cái")}" placeholder="cái, thanh, cuộn..."></div></div>
      </div></details>
      <details class="editor-section" open><summary><span class="editor-section-icon editor-section-stock">${icon("ti-package")}</span><span class="editor-section-copy"><strong>Tồn kho & thông số kỹ thuật</strong><small>Ngưỡng cảnh báo, vị trí và thông số theo danh mục</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        <div class="form-grid"><div class="field"><label>Ngưỡng tồn kho tối thiểu</label><input name="minQty" type="number" min="0" value="${Number(c?.minQty??db.settings.lowStockDefault??3)}"></div>${!c?`<div class="field"><label>Số lượng ban đầu</label><input name="initialQty" type="number" min="0" step="1" value="0" ${can("adjustStock")?"":"disabled"}></div>`:""}</div>
        ${!c?`<div class="field"><label>Vị trí ban đầu</label><select name="initialLocationId">${locOptions(db.locations[0]?.id||"")}</select></div>`:""}
        <div class="field"><label>Thông số theo danh mục</label><div class="form-grid editor-spec-grid" id="specFields">${specInputs(c?.categoryId||"",c?.specs||{})}</div><small class="helper">Các trường được cấu hình trong Danh mục. Có thể tìm kiếm toàn văn theo thông số.</small></div>
      </div></details>
      <details class="editor-section"><summary><span class="editor-section-icon editor-section-files">${icon("ti-library")}</span><span class="editor-section-copy"><strong>Thư viện kỹ thuật</strong><small>Footprint, datasheet, symbol, 3D và hình ảnh</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        <div class="editor-resource-grid">
          <div class="field editor-resource-field"><div class="field-label-row"><label>Footprint / PCB URL hoặc mã thư viện</label>${c?.footprint?`<button type="button" class="link-clear" data-action="clear-component-field" data-field="footprint">Gỡ</button>`:""}</div><div class="link-field"><input name="footprint" value="${esc(c?.footprint||"")}" placeholder="URL HTTPS hoặc mã footprint KiCad"><label class="link-visibility"><input type="checkbox" name="footprintPublic" ${c?.footprintVisibility==="public"?"checked":""}><span>Chia sẻ khách</span></label></div></div>
          <div class="field editor-resource-field"><div class="field-label-row"><label>Datasheet URL</label>${c?.datasheet?`<button type="button" class="link-clear" data-action="clear-component-field" data-field="datasheet">Gỡ</button>`:""}</div><div class="link-field"><input name="datasheet" type="text" value="${esc(c?.datasheet||"")}" placeholder="https://.../datasheet.pdf"><label class="link-visibility"><input type="checkbox" name="datasheetPublic" ${c?.datasheetVisibility==="public"?"checked":""}><span>Chia sẻ khách</span></label></div></div>
          <div class="field editor-resource-field"><div class="field-label-row"><label>Symbol / schematic URL</label>${c?.symbol?`<button type="button" class="link-clear" data-action="clear-component-field" data-field="symbol">Gỡ</button>`:""}</div><div class="link-field"><input name="symbol" type="text" value="${esc(c?.symbol||"")}" placeholder="https://.../symbol.lib"><label class="link-visibility"><input type="checkbox" name="symbolPublic" ${c?.symbolVisibility==="public"?"checked":""}><span>Chia sẻ khách</span></label></div></div>
          <div class="field editor-resource-field"><div class="field-label-row"><label>3D Model URL</label>${c?.model3d?`<button type="button" class="link-clear" data-action="clear-component-field" data-field="model3d">Gỡ</button>`:""}</div><div class="link-field"><input name="model3d" type="text" value="${esc(c?.model3d||"")}" placeholder="https://.../model.step"><label class="link-visibility"><input type="checkbox" name="model3dPublic" ${c?.model3dVisibility==="public"?"checked":""}><span>Chia sẻ khách</span></label></div></div>
        </div>
        ${currentUser?.role==="admin"?'<div class="field"><label>Trang sản phẩm / nguồn mua hàng</label><input name="purchaseUrl" type="url" value="'+esc(c?.purchaseUrl||"")+'" placeholder="https://..."></div>':""}
        <div class="field"><label>Linh kiện thay thế</label><input name="alternatives" value="${esc((c?.alternatives||[]).join(", "))}" placeholder="MPN hoặc mã nội bộ, phân cách dấu phẩy"></div>
        <div class="field"><label>Hình ảnh / render / tài liệu bổ sung</label><textarea name="imageLinks" rows="3" placeholder="Mỗi dòng một URL HTTPS">${esc((c?.images||[]).filter(x=>/^https:\/\//i.test(x)).join("\n"))}</textarea><small class="helper">Quyền truy cập file vẫn do nơi lưu trữ (GitHub, Drive...) quản lý.</small></div>
      </div></details>
      <details class="editor-section"><summary><span class="editor-section-icon editor-section-public">${icon("ti-eye")}</span><span class="editor-section-copy"><strong>Chia sẻ trên Portfolio</strong><small>Hiển thị thông tin kỹ thuật cơ bản, không hiển thị số lượng tồn kho</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        <label class="editor-toggle editor-toggle-featured"><input type="checkbox" name="publicVisible" ${c?.publicVisible===true?"checked":""}><span class="editor-toggle-ui"></span><span class="editor-toggle-copy"><strong>Cho phép khách xem linh kiện này</strong><small>Linh kiện sẽ xuất hiện trong thư viện công khai.</small></span></label>
        <div class="field"><label>Mô tả công khai</label><textarea name="publicDescription" rows="3" placeholder="Vai trò, ứng dụng hoặc đặc điểm nổi bật...">${esc(c?.publicDescription||"")}</textarea></div>
        <div class="editor-toggle-grid"><label class="editor-toggle"><input type="checkbox" name="imagesPublic" ${c?.imageVisibility==="public"?"checked":""}><span class="editor-toggle-ui"></span><span class="editor-toggle-copy"><strong>Chia sẻ hình ảnh</strong><small>Cho phép khách xem các URL hình ảnh bổ sung.</small></span></label></div>
      </div></details>
      <details class="editor-section"><summary><span class="editor-section-icon">${icon("ti-sticky-note")}</span><span class="editor-section-copy"><strong>${currentUser?.role==="admin"?"Ghi chú nội bộ & mua hàng":"Ghi chú nội bộ"}</strong><small>${currentUser?.role==="admin"?"Thông tin nhà cung cấp, đơn giá và hóa đơn gần nhất":"Thông tin chỉ dùng trong workspace"}</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        ${currentUser?.role==="admin"?'<div class="form-grid"><div class="field"><label>Nhà cung cấp</label><input name="supplier" value="'+esc(c?.supplier||"")+'" placeholder="Tên cửa hàng / nhà cung cấp"></div><div class="field"><label>Đơn giá gần nhất</label><input name="purchasePrice" type="number" min="0" step="any" value="'+esc(c?.purchasePrice??"")+'" placeholder="0"></div></div><div class="form-grid"><div class="field"><label>Tiền tệ</label><input name="purchaseCurrency" value="'+esc(c?.purchaseCurrency||"VND")+'" placeholder="VND / USD"></div><div class="field"><label>Số hóa đơn / đơn hàng</label><input name="invoiceNumber" value="'+esc(c?.invoiceNumber||"")+'" placeholder="Mã hóa đơn"></div></div><div class="field"><label>Ngày mua</label><input name="invoiceDate" value="'+esc(c?.invoiceDate||"")+'" placeholder="YYYY-MM-DD hoặc ngày trên hóa đơn"></div>':""}
        <div class="field"><label>Ghi chú</label><textarea name="notes" rows="3" placeholder="Ghi chú riêng về linh kiện...">${esc(c?.notes||"")}</textarea></div>
        <label class="editor-toggle"><input type="checkbox" name="favorite" ${c?.favorite?"checked":""}><span class="editor-toggle-ui"></span><span class="editor-toggle-copy"><strong>Ghim vào yêu thích</strong><small>Đưa linh kiện vào bộ lọc yêu thích.</small></span></label>
      </div></details>
    </form>`;
    modal(c?"Chỉnh sửa linh kiện":"Thêm linh kiện","Điền thông tin cần thiết; mở từng nhóm để quản lý tài liệu và quyền chia sẻ.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="save-component">${icon("ti-device-floppy")} Lưu linh kiện</button>`,true);
    $("#componentCategory").addEventListener("change",e=>{$("#specFields").innerHTML=specInputs(e.target.value,{});});
  }
  async function saveComponent(){
    const form=$("#componentForm");if(!form.reportValidity())return;
    const fd=new FormData(form),id=form.dataset.id,c=id?component(id):null;
    const code=String(fd.get("code")).trim(),name=String(fd.get("name")).trim();
    if(db.components.some(x=>x.code.toLowerCase()===code.toLowerCase()&&x.id!==id)){toast("Mã nội bộ bị trùng","Mỗi linh kiện cần một mã duy nhất.","error");return;}
    const specs={};$$("[data-spec-name]",form).forEach(x=>{if(x.value.trim())specs[x.dataset.specName]=x.value.trim();});
    const linkFields=["datasheet","footprint","symbol","model3d","purchaseUrl"]
    for(const key of linkFields){const value=String(fd.get(key)||"").trim();if(value&&!/^https:\/\//i.test(value)&&!(c&&c[key]===value)&&!(key==="footprint"&&!value.includes("://"))){toast("Liên kết không hợp lệ",key+" cần là URL HTTPS hoặc mã thư viện footprint.","error");return;}}
    const imageLinks=String(fd.get("imageLinks")||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if(imageLinks.some(x=>!/^https:\/\//i.test(x))){toast("Liên kết hình ảnh không hợp lệ","Mỗi dòng phải là một URL HTTPS.","error");return;}
    const data={code,name,categoryId:fd.get("categoryId"),value:fd.get("value"),package:fd.get("package"),manufacturer:fd.get("manufacturer"),mpn:fd.get("mpn"),unit:fd.get("unit")||"cái",minQty:Number(fd.get("minQty")||0),purchaseUrl:currentUser?.role==="admin"?String(fd.get("purchaseUrl")||""):(c?.purchaseUrl||""),supplier:currentUser?.role==="admin"?String(fd.get("supplier")||"").trim():(c?.supplier||""),purchasePrice:currentUser?.role==="admin"?(fd.get("purchasePrice")===""?null:Number(fd.get("purchasePrice"))):(c?.purchasePrice??null),purchaseCurrency:currentUser?.role==="admin"?String(fd.get("purchaseCurrency")||"VND").trim():(c?.purchaseCurrency||""),invoiceNumber:currentUser?.role==="admin"?String(fd.get("invoiceNumber")||"").trim():(c?.invoiceNumber||""),invoiceDate:currentUser?.role==="admin"?String(fd.get("invoiceDate")||"").trim():(c?.invoiceDate||""),footprint:String(fd.get("footprint")||""),symbol:String(fd.get("symbol")||""),model3d:String(fd.get("model3d")||""),datasheet:String(fd.get("datasheet")||""),datasheetVisibility:fd.get("datasheetPublic")==="on"?"public":"internal",footprintVisibility:fd.get("footprintPublic")==="on"?"public":"internal",symbolVisibility:fd.get("symbolPublic")==="on"?"public":"internal",model3dVisibility:fd.get("model3dPublic")==="on"?"public":"internal",images:[...(c?.images||[]).filter(x=>!/^https:\/\//i.test(x)),...imageLinks],imageVisibility:fd.get("imagesPublic")==="on"?"public":"internal",publicVisible:fd.get("publicVisible")==="on",publicDescription:String(fd.get("publicDescription")||"").trim(),alternatives:String(fd.get("alternatives")||"").split(",").map(x=>x.trim()).filter(Boolean),specs,notes:fd.get("notes"),favorite:fd.get("favorite")==="on"};
    if(c)Object.assign(c,data);
    else{
      const fresh={id:uid("cmp"),...data,createdAt:now(),archived:false};db.components.unshift(fresh);
      const initialQty=Math.max(0,Number(fd.get("initialQty")||0)),initialLocation=fd.get("initialLocationId")||db.locations[0]?.id;
      if(initialQty>0&&initialLocation){db.stock.push({id:uid("stk"),componentId:fresh.id,locationId:initialLocation,quantity:initialQty});db.adjustments.push({id:uid("adj"),componentId:fresh.id,locationId:initialLocation,type:"increase",before:0,change:initialQty,after:initialQty,reason:"Khởi tạo dữ liệu",projectId:"",note:"Số lượng ban đầu khi tạo linh kiện",createdAt:now(),user:"Quản trị viên"});}
    }
    if(await persist(c?"Đã cập nhật linh kiện":"Đã thêm linh kiện")){closeModal();render();}
  }


  function loadAiScript(src,ready){
    if(ready())return Promise.resolve();
    if(aiScriptPromises[src])return aiScriptPromises[src];
    aiScriptPromises[src]=new Promise((resolve,reject)=>{
      const script=document.createElement("script");script.src=src;script.async=true;
      script.onload=()=>ready()?resolve():reject(new Error("Thư viện OCR không khởi tạo được."));
      script.onerror=()=>reject(new Error("Không tải được thư viện xử lý tài liệu. Kiểm tra Internet rồi thử lại."));
      document.head.appendChild(script);
    });
    return aiScriptPromises[src];
  }

  function openAiImportModal(){
    if(currentUser?.role!=="admin"){toast("Chỉ Admin","Tính năng nhập linh kiện bằng AI chỉ dành cho tài khoản quản trị.","error");return;}
    const body='<div class="ai-import-intro"><div class="ai-import-mark">'+icon("ti-sparkles")+'</div><div><strong>AI Component Import</strong><p>Dán danh sách linh kiện viết tắt, link sản phẩm hoặc hóa đơn. AI tự tách từng linh kiện thành dòng riêng để bạn kiểm tra trước khi nhập kho.</p></div></div>'+
      '<div class="ai-import-source-grid"><div class="ai-import-source-card"><span class="ai-import-source-icon">'+icon("ti-link")+'</span><strong>Link sản phẩm</strong><label for="aiImportUrl">URL trang sản phẩm</label><input id="aiImportUrl" type="url" placeholder="https://thegioiic.com/..."><small>Trang HTTPS công khai; link trang có dữ liệu sản phẩm sẽ cho kết quả tốt nhất.</small></div>'+
      '<div class="ai-import-source-card"><span class="ai-import-source-icon">'+icon("ti-file-invoice")+'</span><strong>Hóa đơn / ảnh chụp</strong><label for="aiImportFile">Chọn PDF hoặc ảnh</label><input id="aiImportFile" type="file" accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"><small>PDF nhiều trang, JPG, PNG hoặc WebP. Nội dung được OCR trên trình duyệt.</small></div></div>'+
      '<div class="field ai-import-paste"><label for="aiImportText">Dán danh sách linh kiện / nội dung hóa đơn</label><textarea id="aiImportText" rows="5" placeholder="Ví dụ: trở 5k 0805, trở 10 0603, tụ 10uF 16V 0603, IC STM32F103C8T6 x2..."></textarea><small>Không cần xuống dòng. Có thể ngăn cách bằng dấu phẩy hoặc lặp tên linh kiện.</small></div>'+
      '<div class="ai-import-privacy"><i class="ti ti-shield-lock"></i><span>File hóa đơn được đọc ngay trên trình duyệt; website chỉ gửi phần văn bản đã trích xuất đến AI để phân tích, không tự lưu file hóa đơn.</span></div>'+
      '<div class="ai-import-progress" id="aiImportStatus" aria-live="polite">Sẵn sàng phân tích. Chọn một nguồn dữ liệu ở trên.</div>';
    modal("Nhập linh kiện bằng AI","AI tự phân loại danh sách linh kiện, tách từng món thành dòng và tạo bản nháp để Admin kiểm tra.",body,'<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="analyze-ai-import">'+icon("ti-wand")+' Phân tích bằng AI</button>',true);
  }
  function setAiImportStatus(message,working=false){
    const el=$("#aiImportStatus");if(el){el.textContent=message;el.classList.toggle("is-working",!!working);}
  }
  async function extractInvoiceText(file){
    const isPdf=file.type==="application/pdf"||/\.pdf$/i.test(file.name);
    if(isPdf){
      await loadAiScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",()=>!!window.pdfjsLib);
      window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
      const pages=[],pageCount=Math.min(pdf.numPages,8);
      for(let pageNo=1;pageNo<=pageCount;pageNo++){
        setAiImportStatus("Đang đọc PDF: trang "+pageNo+"/"+pageCount+"...",true);
        const page=await pdf.getPage(pageNo),content=await page.getTextContent();
        const lineMap=new Map();
        for(const item of content.items){const value=String(item.str||"").trim();if(!value)continue;const y=Math.round(Number(item.transform?.[5]||0));if(!lineMap.has(y))lineMap.set(y,[]);lineMap.get(y).push({x:Number(item.transform?.[4]||0),value});}
        let text=[...lineMap.entries()].sort((a,b)=>b[0]-a[0]).map(([,parts])=>parts.sort((a,b)=>a.x-b.x).map(x=>x.value).join(" ")).join("\n");
        if(text.trim().length<35){
          await loadAiScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",()=>!!window.Tesseract);
          const viewport=page.getViewport({scale:1.45}),canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
          canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
          await page.render({canvasContext:ctx,viewport}).promise;
          const result=await window.Tesseract.recognize(canvas,"eng+vie",{logger:m=>{if(m.status==="recognizing text")setAiImportStatus("Đang OCR trang "+pageNo+"/"+pageCount+" · "+Math.round((m.progress||0)*100)+"%",true);}});
          text=result.data.text||"";
        }
        if(text.trim())pages.push("TRANG "+pageNo+"\n"+text);
      }
      const result=pages.join("\n\n").slice(0,42000);
      if(result.trim().length<20)throw new Error("Không trích xuất được chữ từ PDF. Hãy dùng bản PDF rõ hơn hoặc ảnh chụp.");
      return result;
    }
    if(!/^image\/(png|jpeg|webp)$/i.test(file.type))throw new Error("Định dạng chưa hỗ trợ. Hãy dùng PDF, JPG, PNG hoặc WebP.");
    await loadAiScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",()=>!!window.Tesseract);
    setAiImportStatus("Đang nhận diện chữ trên ảnh hóa đơn...",true);
    const result=await window.Tesseract.recognize(file,"eng+vie",{logger:m=>{if(m.status==="recognizing text")setAiImportStatus("Đang OCR ảnh · "+Math.round((m.progress||0)*100)+"%",true);}});
    const text=String(result.data.text||"").slice(0,42000);
    if(text.trim().length<20)throw new Error("Ảnh quá mờ hoặc không nhận diện được chữ. Hãy chụp lại rõ hơn.");
    return text;
  }
  async function analyzeComponentSource(){
    if(currentUser?.role!=="admin"){toast("Chỉ Admin","Không đủ quyền sử dụng AI Import.","error");return;}
    const url=$("#aiImportUrl")?.value.trim()||"",file=$("#aiImportFile")?.files?.[0]||null,pasted=$("#aiImportText")?.value.trim()||"";
    if([!!url,!!file,!!pasted].filter(Boolean).length!==1){toast("Chọn một nguồn dữ liệu","Chỉ nhập một link, một file hoặc một đoạn văn bản trong mỗi lần phân tích.","error");return;}
    if(file&&file.size>20000000){toast("File quá lớn","Mỗi hóa đơn tối đa 20 MB.","error");return;}
    let sourceType="text",text="";
    try{
      if(url){if(!/^https:\/\//i.test(url)){toast("Link không hợp lệ","Chỉ hỗ trợ link HTTPS.","error");return;}sourceType="url";}
      else if(file)text=await extractInvoiceText(file);
      else text=pasted;
      setAiImportStatus("Đang gửi dữ liệu đến AI để nhận diện linh kiện...",true);
      const response=await fetch("/api/import/analyze",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({sourceType,url,text,categories:db.categories.map(x=>x.name)})});
      let payload={};try{payload=await response.json();}catch(e){}
      if(!response.ok)throw new Error(payload.error||"Không thể phân tích nguồn dữ liệu.");
      if(!Array.isArray(payload.items)||!payload.items.length)throw new Error("AI không tìm thấy dòng linh kiện phù hợp.");
      openAiImportReview(payload);
    }catch(error){setAiImportStatus(error.message||"Không thể phân tích nguồn dữ liệu.",false);toast("Phân tích chưa thành công",error.message||"Kiểm tra nguồn dữ liệu.","error");}
  }
  function aiSuggestedCode(item,index){
    const token=String(item.mpn||("NEW-"+(index+1))).toUpperCase().replace(/[^A-Z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,19)||("NEW-"+(index+1));
    const base="AI-"+token;let code=base,n=2;
    while(db.components.some(x=>String(x.code||"").toLowerCase()===code.toLowerCase())||pendingAiImport?.items?.slice(0,index).some(x=>String(x.mpn||"").trim().toLowerCase()===String(item.mpn||"").trim().toLowerCase())){code=base+"-"+n;n++;}
    return code;
  }
  function aiSpecsText(specs){return Object.entries(specs||{}).map(([k,v])=>k+": "+v).join("\n");}
  function aiPartsListRowHtml(item,index){
    const existing=db.components.find(x=>item.mpn&&String(x.mpn||"").trim().toLowerCase()===String(item.mpn).trim().toLowerCase());
    const matchCategory=db.categories.find(x=>String(x.name||"").toLowerCase()===String(item.category||"").toLowerCase())||db.categories.find(x=>item.category&&String(x.name||"").toLowerCase().includes(String(item.category).toLowerCase()));
    const categoryOptions='<option value="">Chọn danh mục...</option>'+db.categories.map(x=>'<option value="'+esc(x.id)+'" '+(matchCategory?.id===x.id?"selected":"")+'>'+esc(x.name)+'</option>').join("");
    const componentOptions='<option value="">Chọn linh kiện...</option>'+db.components.map(x=>'<option value="'+esc(x.id)+'" '+(existing?.id===x.id?"selected":"")+'>'+esc(x.name+" · "+(x.mpn||x.code))+'</option>').join("");
    const actionOptions='<option value="new" '+(!existing?"selected":"")+'>Tạo linh kiện mới</option>'+(existing?'<option value="stock" selected>Cộng vào linh kiện đã có</option>':"")+'<option value="skip">Bỏ qua dòng này</option>';
    const confidence=Math.max(0,Math.min(1,Number(item.confidence)||0));
    const quantity=item.quantity==null?1:item.quantity;
    const defaultQtyNote=item.quantityDefaulted?'<div class="ai-parts-assumption"><i class="ti ti-info-circle"></i> Bạn chưa ghi số lượng; hệ thống tạm đặt <strong>1</strong>. Hãy sửa nếu cần.</div>':"";
    return '<article class="ai-import-row ai-import-row-compact" data-ai-row="'+index+'">'+
      '<div class="ai-import-row-head"><div><span class="ai-import-index">LINH KIỆN '+String(index+1).padStart(2,"0")+'</span><h3>'+esc(item.name||item.value||"Linh kiện chưa rõ tên")+'</h3><small>'+esc(item.evidence||"AI nhận diện từ danh sách văn bản")+'</small></div><span class="ai-confidence" data-confidence="'+confidence+'">'+Math.round(confidence*100)+'% tin cậy</span></div>'+
      defaultQtyNote+
      '<div class="form-grid ai-import-grid ai-parts-grid"><div class="field"><label>Hành động</label><select name="action" data-ai-action>'+actionOptions+'</select></div>'+
      (existing?'<div class="field" data-ai-existing-wrap><label>Linh kiện nhận số lượng</label><select name="existingId">'+componentOptions+'</select></div>':'<input type="hidden" name="existingId" value="">')+
      '<div class="field"><label>Tên linh kiện *</label><input name="name" required value="'+esc(item.name||"")+'"></div>'+
      '<div class="field"><label>Giá trị</label><input name="value" value="'+esc(item.value||"")+'" placeholder="Ví dụ: 5 kΩ, 10 µF"></div>'+
      '<div class="field"><label>Package</label><input name="package" value="'+esc(item.package||"")+'" placeholder="0805, 0603..."></div>'+
      '<div class="field"><label>Danh mục *</label><select name="categoryId" required>'+categoryOptions+'</select></div>'+
      '<div class="field"><label>Số lượng</label><input name="quantity" type="number" min="0" step="1" required value="'+esc(String(quantity))+'"></div>'+
      '<div class="field"><label>Vị trí kho</label><select name="locationId">'+locOptions(db.locations[0]?.id||"")+'</select></div>'+
      '<div class="field"><label>Nhà sản xuất</label><input name="manufacturer" value="'+esc(item.manufacturer||"")+'"></div>'+
      '<div class="field"><label>MPN (nếu có)</label><input name="mpn" value="'+esc(item.mpn||"")+'"></div></div>'+
      '<input type="hidden" name="code" value="'+esc(aiSuggestedCode(item,index))+'">'+
      '<input type="hidden" name="unit" value="'+esc(item.unit||"cái")+'">'+
      '<input type="hidden" name="minQty" value="'+Number(db.settings.lowStockDefault??3)+'">'+
      '<input type="hidden" name="unitPrice" value="">'+
      '<input type="hidden" name="currency" value="VND">'+
      '<input type="hidden" name="supplier" value="">'+
      '<input type="hidden" name="invoiceNumber" value="">'+
      '<input type="hidden" name="invoiceDate" value="">'+
      '<input type="hidden" name="datasheet" value="'+esc(item.datasheetUrl||"")+'">'+
      '<input type="hidden" name="footprint" value="'+esc(item.footprintUrl||"")+'">'+
      '<input type="hidden" name="symbol" value="'+esc(item.symbolUrl||"")+'">'+
      '<input type="hidden" name="model3d" value="'+esc(item.model3dUrl||"")+'">'+
      '<input type="hidden" name="imageUrl" value="'+esc(item.imageUrl||"")+'">'+
      '<input type="hidden" name="purchaseUrl" value="'+esc(item.productUrl||"")+'">'+
      '<textarea name="specs" hidden>'+esc(aiSpecsText(item.specs))+'</textarea>'+
      '<input type="checkbox" name="datasheetPublic" hidden>'+
      '<span class="ai-confidence" data-confidence="'+confidence+'" hidden>'+Math.round(confidence*100)+'%</span></article>';
  }
  function aiImportRowHtml(item,index){
    if(pendingAiImport?.inputKind==="parts_list")return aiPartsListRowHtml(item,index);
    const existing=db.components.find(x=>item.mpn&&String(x.mpn||"").trim().toLowerCase()===String(item.mpn).trim().toLowerCase());
    const matchCategory=db.categories.find(x=>String(x.name||"").toLowerCase()===String(item.category||"").toLowerCase())||db.categories.find(x=>item.category&&String(x.name||"").toLowerCase().includes(String(item.category).toLowerCase()));
    const categoryOptions='<option value="">Chọn danh mục...</option>'+db.categories.map(x=>'<option value="'+esc(x.id)+'" '+(matchCategory?.id===x.id?"selected":"")+'>'+esc(x.name)+'</option>').join("");
    const componentOptions='<option value="">Chọn linh kiện...</option>'+db.components.map(x=>'<option value="'+esc(x.id)+'" '+(existing?.id===x.id?"selected":"")+'>'+esc(x.name+" · "+(x.mpn||x.code))+'</option>').join("");
    const actionOptions='<option value="new" '+(!existing?"selected":"")+'>Tạo linh kiện mới</option>'+(existing?'<option value="stock" selected>Cộng vào linh kiện đã có</option>':"")+'<option value="skip">Bỏ qua dòng này</option>';
    const candidates=(item.datasheetCandidates||[]).map(x=>'<div class="ai-import-candidate"><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+icon("ti-file-type-pdf")+esc(x.label||"Datasheet")+'</a><button type="button" data-action="choose-ai-datasheet" data-row="'+index+'" data-url="'+esc(x.url)+'">Chọn link</button></div>').join("");
    const quantity=item.quantity==null?"":String(item.quantity),price=item.unitPrice==null?"":String(item.unitPrice);
    const currency=item.currency||pendingAiImport?.invoice?.currency||"VND",supplier=item.supplier||pendingAiImport?.invoice?.supplier||"";
    const invoiceNumber=item.invoiceNumber||pendingAiImport?.invoice?.invoiceNumber||"",invoiceDate=item.invoiceDate||pendingAiImport?.invoice?.invoiceDate||"";
    const confidence=Math.max(0,Math.min(1,Number(item.confidence)||0));
    return '<article class="ai-import-row" data-ai-row="'+index+'">'+
      '<div class="ai-import-row-head"><div><span class="ai-import-index">ITEM '+String(index+1).padStart(2,"0")+'</span><h3>'+esc(item.name||item.mpn||"Linh kiện chưa rõ tên")+'</h3><small>MPN: '+esc(item.mpn||"Chưa nhận diện")+' · '+esc(item.evidence||"Không có trích dẫn nguồn")+'</small></div><span class="ai-confidence" data-confidence="'+confidence+'">'+Math.round(confidence*100)+'% tin cậy</span></div>'+
      (existing?'<div class="ai-duplicate-warning">'+icon("ti-alert-triangle")+' Đã có linh kiện cùng MPN: '+esc(existing.name)+' ('+esc(existing.code)+'). Kiểm tra trước khi nhập trùng.</div>':"")+
      '<div class="form-grid ai-import-grid"><div class="field"><label>Hành động</label><select name="action" data-ai-action>'+actionOptions+'</select></div>'+
      '<div class="field" data-ai-existing-wrap '+(existing?"":"hidden")+'><label>Linh kiện nhận số lượng</label><select name="existingId">'+componentOptions+'</select></div>'+
      '<div class="field"><label>Mã nội bộ</label><input name="code" value="'+esc(aiSuggestedCode(item,index))+'"></div>'+
      '<div class="field"><label>Tên linh kiện *</label><input name="name" required value="'+esc(item.name||"")+'"></div>'+
      '<div class="field"><label>Danh mục *</label><select name="categoryId" required>'+categoryOptions+'</select></div>'+
      '<div class="field"><label>MPN</label><input name="mpn" value="'+esc(item.mpn||"")+'"></div>'+
      '<div class="field"><label>Nhà sản xuất</label><input name="manufacturer" value="'+esc(item.manufacturer||"")+'"></div>'+
      '<div class="field"><label>Package</label><input name="package" value="'+esc(item.package||"")+'"></div>'+
      '<div class="field"><label>Giá trị / mô tả</label><input name="value" value="'+esc(item.value||"")+'"></div>'+
      '<div class="field"><label>Số lượng nhập *</label><input name="quantity" type="number" min="0" step="1" required value="'+esc(quantity)+'" placeholder="AI chưa đọc được — nhập số lượng"></div>'+
      '<div class="field"><label>Đơn vị</label><input name="unit" value="'+esc(item.unit||"cái")+'"></div>'+
      '<div class="field"><label>Đơn giá</label><input name="unitPrice" type="number" min="0" step="any" value="'+esc(price)+'"></div>'+
      '<div class="field"><label>Tiền tệ</label><input name="currency" value="'+esc(currency)+'"></div>'+
      '<div class="field"><label>Nhà cung cấp</label><input name="supplier" value="'+esc(supplier)+'"></div>'+
      '<div class="field"><label>Số hóa đơn / đơn hàng</label><input name="invoiceNumber" value="'+esc(invoiceNumber)+'"></div>'+
      '<div class="field"><label>Ngày mua</label><input name="invoiceDate" value="'+esc(invoiceDate)+'"></div>'+
      '<div class="field"><label>Vị trí nhập kho</label><select name="locationId">'+locOptions(db.locations[0]?.id||"")+'</select></div>'+
      '<div class="field"><label>Ngưỡng tồn tối thiểu</label><input name="minQty" type="number" min="0" step="1" value="'+Number(db.settings.lowStockDefault??3)+'"></div>'+
      '<div class="field ai-import-span"><label>Datasheet URL</label><input id="aiDatasheet-'+index+'" name="datasheet" type="url" value="'+esc(item.datasheetUrl||"")+'" placeholder="AI tự tìm nếu có link phù hợp"></div>'+
      '<div class="field"><label>Footprint URL</label><input name="footprint" type="url" value="'+esc(item.footprintUrl||"")+'"></div>'+
      '<div class="field"><label>Symbol URL</label><input name="symbol" type="url" value="'+esc(item.symbolUrl||"")+'"></div>'+
      '<div class="field"><label>3D Model URL</label><input name="model3d" type="url" value="'+esc(item.model3dUrl||"")+'"></div>'+
      '<div class="field"><label>Ảnh linh kiện URL</label><input name="imageUrl" type="url" value="'+esc(item.imageUrl||"")+'"></div>'+
      '<div class="field ai-import-span"><label>Link sản phẩm / nguồn mua hàng</label><input name="purchaseUrl" type="url" value="'+esc(item.productUrl||"")+'"></div>'+
      '<div class="field ai-import-span"><label>Thông số kỹ thuật (mỗi dòng: tên: giá trị)</label><textarea name="specs" rows="3">'+esc(aiSpecsText(item.specs))+'</textarea></div></div>'+
      (candidates?'<div class="ai-import-candidates"><strong>Datasheet tìm được — chọn nếu phù hợp</strong>'+candidates+'</div>':'<p class="helper ai-no-datasheet">Chưa tìm được datasheet có thể xác minh. Bạn có thể bổ sung URL sau.</p>')+
      '<label class="ai-import-public"><input type="checkbox" name="datasheetPublic"> Cho phép chia sẻ datasheet trên Portfolio</label></article>';
  }
  function openAiImportReview(data){
    pendingAiImport=data;
    const isPartsList=data.inputKind==="parts_list";
    const invoice=data.invoice||{};
    const cards=data.items.map((item,index)=>aiImportRowHtml(item,index)).join("");
    const invoiceMeta=isPartsList?"":'<div class="form-grid ai-invoice-meta"><div class="field"><label>Nhà cung cấp / cửa hàng</label><input id="aiImportSupplier" value="'+esc(invoice.supplier||"")+'"></div><div class="field"><label>Số hóa đơn</label><input id="aiImportInvoiceNumber" value="'+esc(invoice.invoiceNumber||"")+'"></div><div class="field"><label>Ngày hóa đơn</label><input id="aiImportInvoiceDate" value="'+esc(invoice.invoiceDate||"")+'"></div><div class="field"><label>Tiền tệ mặc định</label><input id="aiImportCurrency" value="'+esc(invoice.currency||"VND")+'"></div></div>';
    const title=isPartsList?"Kiểm tra danh sách linh kiện":"Kiểm tra dữ liệu trước khi nhập";
    const subtitle=isPartsList?"AI đã tách từng mô tả thành linh kiện riêng. Kiểm tra giá trị, package, số lượng, danh mục và vị trí kho trước khi xác nhận.":"Sửa những trường AI chưa đọc chính xác. Số lượng chưa nhận diện được sẽ để trống và bắt buộc nhập.";
    const note=isPartsList?"Số lượng không được ghi rõ sẽ tạm đặt 1 để bạn chỉnh sửa; chưa có dữ liệu nào được lưu trước khi CONFIRM.":"Chưa có dữ liệu nào được ghi. Một lần CONFIRM sẽ tạo linh kiện mới, cộng tồn kho cho MPN trùng nếu bạn chọn, và ghi nhật ký nhập kho.";
    const body='<div class="ai-import-review-summary"><div><span class="eyebrow">AI ANALYSIS COMPLETE</span><h3>'+data.items.length+' dòng linh kiện được nhận diện</h3><p>'+esc(data.note||"Kiểm tra các trường và xác nhận nhập kho.")+'</p></div><span class="tag tag-green">BẢN NHÁP</span></div>'+
      invoiceMeta+
      '<div class="ai-import-review-list" id="aiImportReview">'+cards+'</div>'+
      '<div class="ai-import-confirm-note"><i class="ti ti-shield-check"></i><span>'+note+'</span></div>';
    modal(title,subtitle,body,'<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="confirm-ai-import" type="button">'+icon("ti-check")+' CONFIRM · Nhập '+data.items.length+' dòng</button>',true);
  }
  function parseAiSpecs(value){
    const out={};
    String(value||"").split(/\r?\n/).forEach(line=>{const i=line.indexOf(":")>=0?line.indexOf(":"):line.indexOf("=");if(i>0){const key=line.slice(0,i).trim(),val=line.slice(i+1).trim();if(key&&val)out[key.slice(0,80)]=val.slice(0,220);}});
    return out;
  }
  async function confirmAiImport(){
    if(currentUser?.role!=="admin"||!requireWrite()){toast("Không đủ quyền","Chỉ Admin được nhập dữ liệu bằng AI.","error");return;}
    const rows=$$("#aiImportReview [data-ai-row]");
    if(!rows.length){toast("Không có dữ liệu để nhập","Hãy phân tích lại nguồn sản phẩm hoặc hóa đơn.","error");return;}
    const supplier=$("#aiImportSupplier")?.value.trim()||"",invoiceNumber=$("#aiImportInvoiceNumber")?.value.trim()||"",invoiceDate=$("#aiImportInvoiceDate")?.value.trim()||"",defaultCurrency=$("#aiImportCurrency")?.value.trim()||"VND";
    const operations=[],codes=new Set(db.components.map(x=>String(x.code||"").toLowerCase()));
    for(const row of rows){
      const action=row.querySelector('[name="action"]').value;if(action==="skip")continue;
      const read=name=>row.querySelector('[name="'+name+'"]')?.value.trim()||"";
      const qtyText=read("quantity"),quantity=Number(qtyText);
      if(qtyText===""||!Number.isInteger(quantity)||quantity<0){toast("Thiếu số lượng","Nhập số lượng hợp lệ cho từng dòng linh kiện được chọn.","error");return;}
      const locationId=read("locationId");
      if(quantity>0&&!loc(locationId)){toast("Chưa chọn vị trí","Chọn vị trí lưu kho cho dòng có số lượng lớn hơn 0.","error");return;}
      const datasheet=read("datasheet"),footprint=read("footprint"),symbol=read("symbol"),model3d=read("model3d"),imageUrl=read("imageUrl"),purchaseUrl=read("purchaseUrl");
      for(const [label,url] of [["Datasheet",datasheet],["Footprint",footprint],["Symbol",symbol],["3D Model",model3d],["Ảnh linh kiện",imageUrl],["Link sản phẩm",purchaseUrl]])if(url&&!safeGitHubBomUrl(url)){toast(label+" không hợp lệ","Chỉ chấp nhận URL HTTPS.","error");return;}
      const unitPriceText=read("unitPrice"),unitPrice=unitPriceText===""?null:Number(unitPriceText);
      if(unitPrice!==null&&(!Number.isFinite(unitPrice)||unitPrice<0)){toast("Đơn giá không hợp lệ","Kiểm tra lại đơn giá.","error");return;}
      const op={action,quantity,locationId,existingId:read("existingId"),code:read("code"),name:read("name"),categoryId:read("categoryId"),mpn:read("mpn"),manufacturer:read("manufacturer"),package:read("package"),value:read("value"),unit:read("unit")||"cái",minQty:Number(read("minQty")||0),unitPrice,currency:read("currency")||defaultCurrency,supplier:read("supplier")||supplier,invoiceNumber:read("invoiceNumber")||invoiceNumber,invoiceDate:read("invoiceDate")||invoiceDate,datasheet,footprint,symbol,model3d,imageUrl,purchaseUrl,specs:parseAiSpecs(read("specs")),datasheetPublic:row.querySelector('[name="datasheetPublic"]').checked,confidence:Number(row.querySelector(".ai-confidence")?.dataset.confidence||0)};
      if(action==="new"){
        if(!op.name||!op.code||!op.categoryId||!category(op.categoryId)){toast("Thiếu thông tin bắt buộc","Tên, mã nội bộ và danh mục là bắt buộc cho linh kiện mới.","error");return;}
        const codeKey=op.code.toLowerCase();if(codes.has(codeKey)){toast("Mã nội bộ bị trùng","Đổi mã nội bộ cho dòng "+op.name+" trước khi xác nhận.","error");return;}codes.add(codeKey);
      }else if(action==="stock"&&!component(op.existingId)){toast("Chưa chọn linh kiện hiện có","Chọn linh kiện sẽ nhận số lượng nhập.","error");return;}
      operations.push(op);
    }
    if(!operations.length){toast("Không có dòng để nhập","Tất cả các dòng đang được bỏ qua.","info");return;}
    const stamp=now(),actor=currentUser?.username||"Admin";let created=0,stocked=0;
    for(const op of operations){
      let target;
      if(op.action==="new"){
        target={id:uid("cmp"),code:op.code,name:op.name,categoryId:op.categoryId,value:op.value,package:op.package,manufacturer:op.manufacturer,mpn:op.mpn,unit:op.unit,minQty:op.minQty,footprint:op.footprint,symbol:op.symbol,model3d:op.model3d,datasheet:op.datasheet,datasheetVisibility:op.datasheetPublic?"public":"internal",footprintVisibility:"internal",symbolVisibility:"internal",model3dVisibility:"internal",purchaseUrl:op.purchaseUrl,supplier:op.supplier,purchasePrice:op.unitPrice,purchaseCurrency:op.currency,invoiceNumber:op.invoiceNumber,invoiceDate:op.invoiceDate,datasheetSource:"AI Component Import",importConfidence:op.confidence,images:op.imageUrl?[op.imageUrl]:[],imageVisibility:"internal",publicVisible:false,publicDescription:"",alternatives:[],specs:op.specs,notes:"",favorite:false,createdAt:stamp,archived:false};
        db.components.unshift(target);created++;
      }else{
        target=component(op.existingId);
        if(!target.datasheet&&op.datasheet){target.datasheet=op.datasheet;target.datasheetVisibility=op.datasheetPublic?"public":"internal";target.datasheetSource="AI Component Import";}
        if(!target.footprint&&op.footprint)target.footprint=op.footprint;
        if(!target.symbol&&op.symbol)target.symbol=op.symbol;
        if(!target.model3d&&op.model3d)target.model3d=op.model3d;
        if(op.imageUrl){target.images=target.images||[];if(!target.images.includes(op.imageUrl))target.images.push(op.imageUrl);}
        if(!target.purchaseUrl&&op.purchaseUrl)target.purchaseUrl=op.purchaseUrl;
        if(!target.supplier&&op.supplier)target.supplier=op.supplier;
        if(target.purchasePrice==null&&op.unitPrice!=null){target.purchasePrice=op.unitPrice;target.purchaseCurrency=op.currency;}
        if(!target.invoiceNumber&&op.invoiceNumber)target.invoiceNumber=op.invoiceNumber;
        if(!target.invoiceDate&&op.invoiceDate)target.invoiceDate=op.invoiceDate;
        stocked++;
      }
      if(op.quantity>0){
        const stock=ensureStock(target.id,op.locationId),before=Number(stock.quantity||0);stock.quantity=before+op.quantity;
        db.adjustments.push({id:uid("adj"),componentId:target.id,locationId:op.locationId,type:"increase",before,change:op.quantity,after:stock.quantity,reason:"Nhập hàng bằng AI",projectId:"",note:(op.invoiceNumber?"Hóa đơn "+op.invoiceNumber+" · ":"")+(op.supplier?"Nhà cung cấp "+op.supplier+" · ":"")+"AI Component Import",createdAt:stamp,user:actor});
      }
    }
    if(await persist("Đã xác nhận nhập linh kiện")){closeModal();render();toast("AI Import hoàn tất",created+" linh kiện mới · "+stocked+" dòng cộng vào linh kiện có sẵn.");}
  }

  function openAdjustment(id){
    if(!requireWrite())return;
    const c=component(id);if(!c)return;
    activeAdjust="increase";
    const rows=stockRows(id);
    const defaultLoc=rows[0]?.locationId||db.locations[0]?.id||"";
    const body=`<div class="adjust-summary"><div><span class="summary-label">Linh kiện</span><strong style="font-size:calc(11px * var(--font-scale,1))">${esc(c.name)}</strong><div class="helper">${esc(c.code)} · ${esc(c.package||"")}</div></div><div style="text-align:right"><span class="summary-label">Tổng hiện tại</span><strong>${fmt(qty(id))}</strong></div></div>
      <div class="adjust-types"><button class="adjust-type selected" data-adjust-type="increase">${icon("ti-plus-circle")}Tăng</button><button class="adjust-type" data-adjust-type="decrease">${icon("ti-minus-circle")}Giảm</button><button class="adjust-type" data-adjust-type="set">${icon("ti-replace")}Đặt lại</button><button class="adjust-type" data-adjust-type="transfer">${icon("ti-arrows-exchange")}Chuyển vị trí</button></div>
      <form id="adjustForm" data-id="${id}">
        <div id="adjustSingle"><div class="form-grid"><div class="field"><label>Vị trí</label><select name="locationId">${locOptions(defaultLoc)}</select></div><div class="field"><label id="amountLabel">Số lượng tăng</label><input name="amount" id="adjustAmount" type="number" min="0" step="1" value="1" required></div></div></div>
        <div id="adjustTransfer" class="hidden"><div class="form-grid"><div class="field"><label>Từ vị trí</label><select name="fromLocationId">${locOptions(defaultLoc)}</select></div><div class="field"><label>Đến vị trí</label><select name="toLocationId">${locOptions(db.locations.find(l=>l.id!==defaultLoc)?.id||"")}</select></div></div><div class="field"><label>Số lượng chuyển</label><input name="transferQty" id="transferQty" type="number" min="1" step="1" value="1"></div></div>
        <div class="form-grid"><div class="field"><label>Lý do *</label><select name="reason" id="adjustReason"><option>Sử dụng cho dự án</option><option>Kiểm kê thực tế</option><option>Linh kiện hỏng</option><option>Thất lạc</option><option>Phát hiện thêm linh kiện</option><option>Điều chỉnh sai số liệu</option><option>Khởi tạo dữ liệu</option><option>Khác</option></select></div><div class="field" id="adjustProjectField"><label>Dự án liên quan</label><select name="projectId">${projectOptions()}</select></div></div>
        <div class="field"><label>Ghi chú</label><textarea name="note" placeholder="Mô tả lý do điều chỉnh..."></textarea></div>
        <div class="preview-box"><span id="adjustPreviewLabel">Số lượng sau điều chỉnh (tổng)</span><strong id="adjustPreview">${fmt(qty(id))} ${esc(c.unit)}</strong></div>
      </form>`;
    modal("Điều chỉnh số lượng","Tăng, giảm, đặt lại hoặc chuyển linh kiện giữa các vị trí.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="save-adjustment">${icon("ti-check")} Xác nhận</button>`);
    $("#adjustAmount").addEventListener("input",()=>updateAdjustPreview(id));
    $("#transferQty").addEventListener("input",()=>updateAdjustPreview(id));
    $("#adjustReason").addEventListener("change",()=>{$("#adjustProjectField").classList.toggle("hidden",$("#adjustReason").value!=="Sử dụng cho dự án");});
  }
  function updateAdjustPreview(id){
    const c=component(id),form=$("#adjustForm");if(!c||!form)return;
    const amount=Number($("#adjustAmount").value||0),locId=form.elements.locationId.value;
    const row=stockRows(id).find(s=>s.locationId===locId),current=Number(row?.quantity||0);
    let next=activeAdjust==="increase"?qty(id)+amount:activeAdjust==="decrease"?qty(id)-amount:activeAdjust==="set"?qty(id)-current+amount:qty(id);
    if(activeAdjust==="transfer")next=qty(id);
    $("#adjustPreview").textContent=fmt(next)+" "+c.unit;
    $("#adjustPreview").style.color=next<0?"var(--red)":"var(--green)";
    $("#amountLabel").textContent=activeAdjust==="increase"?"Số lượng tăng":activeAdjust==="decrease"?"Số lượng giảm":"Số lượng mới tại vị trí";
    $("#adjustPreviewLabel").textContent=activeAdjust==="transfer"?"Tổng số lượng không đổi":"Số lượng sau điều chỉnh (tổng)";
  }
  function ensureStock(componentId,locationId){
    let s=db.stock.find(x=>x.componentId===componentId&&x.locationId===locationId);
    if(!s){s={id:uid("stk"),componentId,locationId,quantity:0};db.stock.push(s);}
    return s;
  }
  async function saveAdjustment(){
    const form=$("#adjustForm");if(!form.reportValidity())return;
    const id=form.dataset.id,c=component(id),fd=new FormData(form),reason=fd.get("reason"),note=fd.get("note"),projectId=fd.get("projectId")||"";
    if(activeAdjust==="transfer"){
      const from=fd.get("fromLocationId"),to=fd.get("toLocationId"),n=Number(fd.get("transferQty")),src=db.stock.find(s=>s.componentId===id&&s.locationId===from);
      if(from===to){toast("Vị trí không hợp lệ","Vị trí nguồn và đích phải khác nhau.","error");return;}
      if(!Number.isInteger(n)||n<=0||!src||src.quantity<n){toast("Không đủ số lượng","Kiểm tra số lượng tại vị trí nguồn.","error");return;}
      const before=src.quantity;src.quantity-=n;const dst=ensureStock(id,to);const after=dst.quantity;dst.quantity+=n;
      db.adjustments.push({id:uid("adj"),componentId:id,type:"transfer",change:0,transferQty:n,fromLocationId:from,toLocationId:to,reason:"Chuyển vị trí",note,createdAt:now(),user:"Quản trị viên"});
    }else{
      const locId=fd.get("locationId"),n=Number(fd.get("amount")),s=ensureStock(id,locId),before=s.quantity;
      if(!Number.isInteger(n)||n<0){toast("Số lượng không hợp lệ","Nhập số nguyên không âm.","error");return;}
      let after=activeAdjust==="increase"?before+n:activeAdjust==="decrease"?before-n:n;
      if(after<0){toast("Không đủ số lượng","Không thể giảm quá số đang có tại vị trí này.","error");return;}
      if(after===before){toast("Không có thay đổi","Số lượng mới trùng với số lượng hiện tại.","info");return;}
      s.quantity=after;const delta=after-before;
      db.adjustments.push({id:uid("adj"),componentId:id,locationId:locId,type:activeAdjust==="increase"?"increase":activeAdjust==="decrease"?"decrease":"set",before,change:delta,after,reason,projectId,note,createdAt:now(),user:"Quản trị viên"});
    }
    if(await persist("Đã lưu điều chỉnh")){closeModal();render();}
  }

  function quickAdjust(id,delta){
    if(!requireWrite())return;
    const c=component(id);if(!c)return;
    if(delta<0&&qty(id)<=0){toast("Linh kiện đã hết","Không thể giảm thêm số lượng.","error");return;}
    let target=null;
    if(locationFilter!=="all"&&loc(locationFilter))target=loc(locationFilter);
    else{
      const rows=stockRows(id);
      const positive=[...new Set(rows.filter(s=>Number(s.quantity)>0).map(s=>s.locationId))];
      if(delta<0&&positive.length===1)target=loc(positive[0]);
      else if(rows.length===1)target=loc(rows[0].locationId);
      else if(rows.length===0&&db.locations.length===1)target=db.locations[0];
    }
    if(target){applyQuickAdjust(id,target.id,1,delta,"Điều chỉnh nhanh");return;}
    openQuickAdjust(id,delta);
  }
  function openQuickAdjust(id,delta=1){
    const c=component(id);if(!c)return;
    if(!db.locations.length){
      modal("Chưa có vị trí lưu trữ","Cần tạo ít nhất một vị trí trước khi điều chỉnh số lượng.",`<div class="sync-panel"><i class="ti ti-map-pin"></i><div><strong>Kho chưa có vị trí</strong><p>Vào mục Vị trí lưu trữ để tạo tủ, hộp hoặc khay rồi quay lại.</p></div></div>`,`<button class="btn" data-action="close">Đóng</button><button class="btn btn-primary" data-action="goto-locations">Tạo vị trí</button>`);
      return;
    }
    const candidates=delta<0?db.locations.filter(l=>Number(db.stock.find(s=>s.componentId===id&&s.locationId===l.id)?.quantity||0)>0):db.locations;
    const options=(candidates.length?candidates:db.locations).map(l=>`<option value="${l.id}" ${locationFilter===l.id?"selected":""}>${esc(locPath(l.id))} · ${fmt(db.stock.find(s=>s.componentId===id&&s.locationId===l.id)?.quantity||0)} ${esc(c.unit)}</option>`).join("");
    const body=`<div class="detail-hero"><div class="part-avatar">${icon(category(c.categoryId).icon)}</div><div style="flex:1"><h3>${esc(c.name)}</h3><p>${esc(c.code)} · Tổng tồn ${fmt(qty(id))} ${esc(c.unit)}</p></div></div>
      <form id="quickAdjustForm" data-id="${id}"><div class="field"><label>Vị trí lưu trữ</label><select name="locationId" required>${options}</select></div><div class="field"><label>Số lượng thay đổi</label><input name="amount" type="number" min="1" step="1" value="1" required></div><div class="field"><label>Lý do (không bắt buộc)</label><input name="reason" value="Điều chỉnh nhanh" placeholder="Nhập lý do"></div></form>
      <div class="helper">Nút − sẽ giảm số lượng tại vị trí đã chọn; nút + sẽ tăng. Mỗi lần xác nhận được ghi vào lịch sử.</div>`;
    modal("Điều chỉnh nhanh số lượng","Chọn vị trí và lượng thay đổi.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-danger" data-action="commit-quick-adjust" data-delta="-1">− Giảm</button><button class="btn btn-primary" data-action="commit-quick-adjust" data-delta="1">+ Tăng</button>`);
  }
  async function applyQuickAdjust(id,locationId,amount,delta,reason="Điều chỉnh nhanh"){
    if(!requireWrite())return;
    const c=component(id);if(!c||!loc(locationId))return;
    amount=Number(amount);if(!Number.isInteger(amount)||amount<1){toast("Số lượng không hợp lệ","Nhập số nguyên lớn hơn 0.","error");return;}
    const s=ensureStock(id,locationId),before=Number(s.quantity||0),change=amount*delta,after=before+change;
    if(after<0){toast("Không đủ số lượng","Không thể giảm quá số đang có tại vị trí này.","error");return;}
    s.quantity=after;
    db.adjustments.push({id:uid("adj"),componentId:id,locationId,type:delta>0?"increase":"decrease",before,change,after,reason:reason||"Điều chỉnh nhanh",projectId:"",note:"Điều chỉnh nhanh bằng nút + / −",createdAt:now(),user:"Quản trị viên"});
    if(await persist(delta>0?"Đã tăng số lượng":"Đã giảm số lượng")){closeModal();render();}
  }
  async function commitQuickAdjust(delta){
    const f=$("#quickAdjustForm");if(!f)return;
    const fd=new FormData(f),id=f.dataset.id;
    await applyQuickAdjust(id,fd.get("locationId"),fd.get("amount"),delta,String(fd.get("reason")||"Điều chỉnh nhanh"));
  }

  function askDeleteComponent(id){
    if(!requireWrite())return;const c=component(id);if(!c)return;
    const stock=qty(id),bom=db.bom.filter(x=>x.componentId===id).length,logs=db.adjustments.filter(x=>x.componentId===id).length;
    const body=`<div class="sync-panel"><i class="ti ti-alert-triangle"></i><div><strong>Xóa vĩnh viễn ${esc(c.name)} (${esc(c.code)})?</strong><p>Thao tác này sẽ xóa thông tin linh kiện, tồn kho hiện tại và các dòng BOM liên quan. ${fmt(stock)} đơn vị tồn kho sẽ bị xóa khỏi số liệu hiện tại. ${bom} dòng BOM sẽ bị gỡ.</p><p>${logs} bản ghi lịch sử vẫn được giữ kèm tên và mã linh kiện để tra cứu.</p></div></div>`;
    modal("Xác nhận xóa linh kiện","Không thể hoàn tác thao tác này.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-danger" data-action="confirm-delete-component" data-id="${id}">${icon("ti-trash")} Xóa vĩnh viễn</button>`);
  }
  async function confirmDeleteComponent(id){
    if(!requireWrite())return;const c=component(id);if(!c)return;
    const componentFiles=[c.datasheet,c.footprint,c.symbol,c.model3d,...(c.images||[])].filter(Boolean);
    db.adjustments.filter(a=>a.componentId===id).forEach(a=>{a.componentName=c.name;a.componentCode=c.code;a.componentUnit=c.unit;});
    db.stock=db.stock.filter(s=>s.componentId!==id);
    db.bom=db.bom.filter(b=>b.componentId!==id);
    db.components=db.components.filter(x=>x.id!==id);
    db.components.forEach(x=>{x.alternatives=(x.alternatives||[]).filter(v=>v!==c.code&&v!==c.mpn);});
    selected.delete(id);
    const recent=recentViews.filter(x=>x!==id);localStorage.setItem("thien-v2-recent",JSON.stringify(recent));
    if(await persist("Đã xóa linh kiện")){
      for(const path of [...new Set(componentFiles)])if(!db.components.some(x=>["datasheet","footprint","symbol","model3d"].some(k=>x[k]===path)||(x.images||[]).includes(path))){try{await ThienStore.deleteAttachment(path);}catch(e){}}
      closeModal();render();
    }
  }
  async function bulkDeleteComponents(){
    if(!requireWrite()||!selected.size)return;
    const ids=[...selected],names=ids.map(id=>component(id)?.name).filter(Boolean);
    if(!confirm(`Xóa vĩnh viễn ${ids.length} linh kiện đã chọn? Tồn kho và dòng BOM liên quan sẽ bị xóa; lịch sử vẫn được giữ.`))return;
    const files=[];
    for(const id of ids){const c=component(id);if(!c)continue;files.push(c.datasheet,c.footprint,c.symbol,c.model3d,...(c.images||[]));db.adjustments.filter(a=>a.componentId===id).forEach(a=>{a.componentName=c.name;a.componentCode=c.code;a.componentUnit=c.unit;});}
    db.stock=db.stock.filter(s=>!ids.includes(s.componentId));db.bom=db.bom.filter(b=>!ids.includes(b.componentId));db.components=db.components.filter(c=>!ids.includes(c.id));selected.clear();
    if(await persist("Đã xóa linh kiện đã chọn")){for(const path of [...new Set(files.filter(Boolean))])if(!db.components.some(x=>["datasheet","footprint","symbol","model3d"].some(k=>x[k]===path)||(x.images||[]).includes(path))){try{await ThienStore.deleteAttachment(path);}catch(e){}}render();}
  }
  function askDeleteCategory(id){
    if(!requireWrite())return;const c=category(id);if(!db.categories.some(x=>x.id===id))return;
    const used=db.components.filter(x=>x.categoryId===id),others=db.categories.filter(x=>x.id!==id);
    const body=used.length&&others.length?`<p>Danh mục <strong>${esc(c.name)}</strong> đang được dùng bởi ${used.length} linh kiện. Chọn danh mục thay thế để chuyển các linh kiện trước khi xóa.</p><div class="field"><label>Danh mục thay thế</label><select id="categoryDeleteTarget">${others.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select></div>`:
      used.length?`<div class="sync-panel"><i class="ti ti-alert-triangle"></i><div><strong>Danh mục đang được sử dụng</strong><p>${used.length} linh kiện đang thuộc danh mục này. Hãy tạo thêm một danh mục khác hoặc chuyển các linh kiện sang danh mục khác trước khi xóa.</p></div></div>`:
      `<p>Bạn có chắc muốn xóa danh mục <strong>${esc(c.name)}</strong> không?</p>`;
    const canDelete=!used.length||others.length;
    modal("Xóa danh mục","Kiểm tra liên kết trước khi xóa.",body,`<button class="btn" data-action="close">Đóng</button>${canDelete?`<button class="btn btn-danger" data-action="confirm-delete-category" data-id="${id}">${icon("ti-trash")} Xóa danh mục</button>`:""}`);
  }
  async function confirmDeleteCategory(id){
    if(!requireWrite())return;const used=db.components.filter(x=>x.categoryId===id),others=db.categories.filter(x=>x.id!==id);
    if(used.length){const target=$("#categoryDeleteTarget")?.value;if(!target||!others.some(x=>x.id===target)){toast("Chưa chọn danh mục thay thế","Không thể xóa danh mục đang được sử dụng.","error");return;}used.forEach(c=>c.categoryId=target);}
    db.categories=db.categories.filter(x=>x.id!==id);
    if(await persist("Đã xóa danh mục")){closeModal();render();}
  }
  function askDeleteLocation(id){
    if(!requireWrite())return;const l=loc(id);if(!l)return;
    const children=db.locations.filter(x=>x.parentId===id),stock=db.stock.filter(s=>s.locationId===id&&Number(s.quantity)>0);
    const blocked=children.length||stock.length;
    const body=blocked?`<div class="sync-panel"><i class="ti ti-alert-triangle"></i><div><strong>Chưa thể xóa vị trí ${esc(locPath(id))}</strong><p>${children.length?`${children.length} vị trí con đang nằm bên dưới. `:""}${stock.length?`${stock.length} dòng tồn kho vẫn còn số lượng. `:""}Hãy chuyển vị trí con hoặc chuyển hết tồn kho sang vị trí khác trước.</p></div></div>${stock.length?`<div class="activity-list">${stock.map(s=>{const c=component(s.componentId);return `<div class="activity-item"><div class="activity-copy"><strong>${esc(c?.name||"Linh kiện")}</strong><span>${fmt(s.quantity)} ${esc(c?.unit||"cái")}</span></div></div>`}).join("")}</div>`:""}`:
      `<p>Xóa vị trí <strong>${esc(locPath(id))}</strong>? Các bản ghi lịch sử sẽ giữ lại đường dẫn vị trí cũ để tra cứu.</p>`;
    modal("Xóa vị trí lưu trữ","Không xóa vị trí đang chứa hàng hoặc có vị trí con.",body,`<button class="btn" data-action="close">Đóng</button>${blocked?"":`<button class="btn btn-danger" data-action="confirm-delete-location" data-id="${id}">${icon("ti-trash")} Xóa vị trí</button>`}`);
  }
  async function confirmDeleteLocation(id){
    if(!requireWrite())return;const l=loc(id);if(!l)return;
    if(db.locations.some(x=>x.parentId===id)||db.stock.some(s=>s.locationId===id&&Number(s.quantity)>0)){toast("Vị trí chưa trống","Chuyển hàng và xử lý vị trí con trước khi xóa.","error");return;}
    const path=locPath(id);
    db.adjustments.forEach(a=>{
      if(a.locationId===id)a.locationPathSnapshot=path;
      if(a.fromLocationId===id)a.fromLocationPathSnapshot=path;
      if(a.toLocationId===id)a.toLocationPathSnapshot=path;
    });
    db.stock=db.stock.filter(s=>s.locationId!==id);
    db.locations=db.locations.filter(x=>x.id!==id);
    if(await persist("Đã xóa vị trí")){closeModal();render();}
  }
  function askDeleteProject(id){
    if(!requireWrite())return;const p=project(id);if(!p)return;
    const rows=db.bom.filter(x=>x.projectId===id);
    const body=`<div class="sync-panel"><i class="ti ti-alert-triangle"></i><div><strong>Xóa dự án ${esc(p.name)}?</strong><p>${rows.length} dòng BOM của dự án sẽ bị xóa. Các bản ghi điều chỉnh kho đã phát sinh vẫn được giữ lại trong lịch sử.</p></div></div>`;
    modal("Xóa dự án","Xóa dự án và các dòng BOM liên quan.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-danger" data-action="confirm-delete-project" data-id="${id}">${icon("ti-trash")} Xóa dự án</button>`);
  }
  async function confirmDeleteProject(id){
    if(!requireWrite())return;const p=project(id);if(!p)return;
    db.adjustments.filter(a=>a.projectId===id).forEach(a=>a.projectNameSnapshot=p.name);
    db.bom=db.bom.filter(x=>x.projectId!==id);
    db.projects=db.projects.filter(x=>x.id!==id);
    if(await persist("Đã xóa dự án")){closeModal();render();}
  }

  function viewComponent(id){
    const c=component(id);if(!c)return;
    const cat=category(c.categoryId);
    recentViews.unshift(id);const recent=[...new Set(recentViews)].slice(0,8);localStorage.setItem("thien-v2-recent",JSON.stringify(recent));
    const docs=[["Datasheet",c.datasheet,"ti-file-type-pdf"],["Footprint",c.footprint,"ti-circuit-board"],["Symbol",c.symbol,"ti-schema"],["3D Model",c.model3d,"ti-cube"],...(currentUser?.role==="admin"?[["Nguồn sản phẩm",c.purchaseUrl,"ti-shopping-bag"]]:[]),...(c.images||[]).map(x=>["Image",x,"ti-photo"])];
    const alternatives=(c.alternatives||[]).map(a=>{const found=db.components.find(x=>x.code===a||x.mpn===a);return found?`<button class="btn btn-sm" data-action="view-component" data-id="${found.id}">${esc(found.name)} (${esc(found.code)})</button>`:`<span class="tag tag-gray">${esc(a)}</span>`}).join("");
    const body=`<div class="detail-hero"><div class="part-avatar">${icon(cat.icon)}</div><div style="flex:1"><h3>${esc(c.name)}</h3><p>${esc(c.code)} · ${esc(c.mpn||"No MPN")} · ${esc(cat.name)}</p></div>${status(c)}</div>
      <div class="detail-grid">${[["Giá trị",c.value],["Package",c.package],["Nhà sản xuất",c.manufacturer],...(currentUser?.role==="admin"?[["Nhà cung cấp",c.supplier],["Đơn giá gần nhất",c.purchasePrice==null?"":fmt(c.purchasePrice)+" "+(c.purchaseCurrency||"")],["Số hóa đơn",c.invoiceNumber],["Ngày mua",c.invoiceDate]]:[]),...(can("viewStock")?[["Tổng số lượng",fmt(qty(id))+" "+c.unit],["Ngưỡng cảnh báo",c.minQty]]:[]),["Danh mục",cat.name],...Object.entries(c.specs||{}),["MPN",c.mpn],["Footprint",c.footprint],["Symbol",c.symbol]].map(([k,v])=>`<div class="detail-field"><span>${esc(k)}</span><strong>${esc(v||"—")}</strong></div>`).join("")}</div>
      ${can("viewStock")?`<h3 style="font-size:calc(10px * var(--font-scale,1));margin:16px 0 7px">Phân bổ theo vị trí</h3><div class="doc-list">${stockRows(id).map(s=>`<div class="stock-location-row"><span>${icon("ti-map-pin")} ${esc(locPath(s.locationId))}</span><strong>${fmt(s.quantity)} ${esc(c.unit)}</strong><span>${s.quantity===0?`<span class="tag tag-red">Hết</span>`:`<span class="tag tag-green">Tồn</span>`}</span></div>`).join("")||`<span class="helper">Chưa có vị trí tồn kho.</span>`}</div>`:""}
      <h3 style="font-size:calc(10px * var(--font-scale,1));margin:16px 0 7px">Tài liệu kỹ thuật</h3><div class="doc-list">${docs.filter(x=>x[1]).map(x=>`<div class="doc-row">${icon(x[2])}<a href="${esc(String(x[1]).startsWith("r2:")?ThienStore.fileUrl(x[1]):x[1])}" target="_blank" rel="noopener">${esc(x[0])} · ${esc(String(x[1]).split("/").pop())}</a><span>Đã liên kết</span></div>`).join("")||`<span class="helper">Chưa có tài liệu. Chỉnh sửa linh kiện để thêm liên kết URL.</span>`}</div>
      ${c.notes?`<div class="detail-field" style="margin-top:12px"><span>Ghi chú</span><strong>${esc(c.notes)}</strong></div>`:""}
      ${alternatives?`<h3 style="font-size:calc(10px * var(--font-scale,1));margin:16px 0 7px">Linh kiện thay thế / tương đương</h3><div class="quick-actions">${alternatives}</div>`:""}
      <h3 style="font-size:calc(10px * var(--font-scale,1));margin:16px 0 7px">Lịch sử gần đây</h3><div class="activity-list">${db.adjustments.filter(a=>a.componentId===id).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,4).map(activity).join("")||`<span class="helper">Chưa có lịch sử.</span>`}</div>`;
    const foot=`<button class="btn" data-action="close">Đóng</button><button class="btn" data-action="label" data-id="${id}">${icon("ti-qrcode")} QR / Tem</button>${writable()?`<button class="btn btn-danger" data-action="delete-component" data-id="${id}">${icon("ti-trash")} Xóa</button><button class="btn" data-action="edit-component" data-id="${id}">${icon("ti-pencil")} Sửa</button><button class="btn btn-primary" data-action="adjust" data-id="${id}">${icon("ti-adjustments")} Điều chỉnh</button>`:""}`;
    modal("Chi tiết linh kiện","Thông số kỹ thuật, tồn kho theo vị trí và tài liệu.",body,foot,true);
  }


  const CATEGORY_ICON_OPTIONS=[
    ["ti-cpu","Vi điều khiển"],["ti-circuit-battery","Mạch nguồn"],["ti-battery","Pin"],["ti-battery-charging","Sạc pin"],
    ["ti-bolt","Điện áp"],["ti-plug","Đầu nối"],["ti-usb","USB"],["ti-wifi","Wi-Fi"],["ti-bluetooth","Bluetooth"],["ti-antenna","Ăng-ten"],
    ["ti-router","Mạng"],["ti-device-desktop","Thiết bị"],["ti-device-mobile","Di động"],["ti-server","Máy chủ"],["ti-database","Cơ sở dữ liệu"],["ti-memory","Bộ nhớ"],
    ["ti-box","Linh kiện"],["ti-package","Gói linh kiện"],["ti-stack-2","Module"],["ti-puzzle","Khối chức năng"],["ti-settings","Cấu hình"],["ti-tools","Dụng cụ"],
    ["ti-tool","Sửa chữa"],["ti-screwdriver","Tua vít"],["ti-gauge","Đồng hồ đo"],["ti-thermometer","Nhiệt độ"],["ti-bulb","Bóng đèn"],["ti-bulb","Ý tưởng"],
    ["ti-circuit-resistor","Điện trở"],["ti-circuit-resistor","Điện trở mạch"],["ti-circuit-capacitor","Tụ điện"],["ti-circuit-inductor","Cuộn cảm"],
    ["ti-wave-sine","Tín hiệu"],["ti-activity","Hoạt động"],["ti-chart-bar","Thống kê"],["ti-file-description","Datasheet"],["ti-book","Tài liệu"],
    ["ti-folder","Thư mục"],["ti-photo","Hình ảnh"],["ti-camera","Camera"],["ti-printer","In ấn"],["ti-magnet","Nam châm"],["ti-flask","Thí nghiệm"],
    ["ti-robot","Robot"],["ti-code","Lập trình"],["ti-terminal","Terminal"],["ti-microscope","Kỹ thuật"],["ti-ruler","Kích thước"],
    ["ti-home","Nhà"],["ti-building-warehouse","Kho"],["ti-archive","Lưu trữ"],["ti-tag","Nhãn"],["ti-category","Danh mục"]
  ];
  function categoryIconPicker(selected="ti-box",color="#5875ed"){
    const current=CATEGORY_ICON_OPTIONS.find(x=>x[0]===selected);
    const label=current?.[1]||"Icon tùy chỉnh";
    return `<div class="category-icon-picker">
      <input type="hidden" name="icon" id="categoryIconValue" value="${esc(selected)}">
      <div class="category-icon-selected">
        <span class="category-icon-preview" id="categoryIconPreview" style="background:${color}20;color:${color}">${icon(selected)}</span>
        <span class="category-icon-meta"><strong id="categoryIconName">${esc(selected)}</strong><small id="categoryIconLabel">${esc(label)}</small></span>
        <span class="category-icon-check"><i class="ti ti-check"></i></span>
      </div>
      <div class="category-icon-search"><i class="ti ti-search"></i><input type="search" id="categoryIconSearch" placeholder="Tìm icon: CPU, pin, nguồn, Wi-Fi..." autocomplete="off"></div>
      <div class="category-icon-grid" id="categoryIconGrid">${CATEGORY_ICON_OPTIONS.map(([name,text])=>`<button type="button" class="category-icon-option ${name===selected?"selected":""}" data-action="select-category-icon" data-icon="${name}" data-label="${esc(text)}" title="${esc(text)}"><i class="ti ${name}"></i><span>${esc(text)}</span></button>`).join("")}</div>
      <div class="category-icon-empty" id="categoryIconEmpty" hidden>Không tìm thấy icon phù hợp. Thử từ khóa khác.</div>
      <div class="category-icon-footer"><span id="categoryIconCount">${CATEGORY_ICON_OPTIONS.length} biểu tượng</span><a href="https://tabler.io/icons" target="_blank" rel="noopener">Xem toàn bộ thư viện Tabler <i class="ti ti-external-link"></i></a></div>
    </div>`;
  }
  function openCategoryForm(id=null){
    if(!requireWrite())return;const c=id?category(id):null;
    const color=c?.color||"#5875ed";
    const body=`<form id="categoryForm" data-id="${id||""}"><div class="form-grid"><div class="field"><label>Tên danh mục *</label><input name="name" required value="${esc(c?.name||"")}" placeholder="VD: IC nguồn"></div><div class="field"><label>Slug</label><input name="slug" value="${esc(c?.slug||"custom")}" placeholder="ic-nguon"></div></div><div class="field"><label>Mô tả</label><textarea name="description">${esc(c?.description||"")}</textarea></div><div class="form-grid category-appearance-grid"><div class="field"><label>Biểu tượng danh mục</label>${categoryIconPicker(c?.icon||"ti-box",color)}</div><div class="field"><label>Màu nhận diện</label><div class="category-color-control"><input id="categoryColor" name="color" type="color" value="${color}" style="height:40px;padding:3px"><span>Chọn màu đại diện. Xem trước icon bên trái.</span></div></div></div><div class="field"><label>Trường thông số kỹ thuật (mỗi dòng một trường)</label><textarea name="specFields">${esc((c?.specFields||[]).join("\\n"))}</textarea></div></form>`;
    modal(c?"Sửa danh mục":"Thêm danh mục","Tìm kiếm, chọn biểu tượng và xem trước màu sắc trước khi lưu.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="save-category">Lưu danh mục</button>`);
  }
  async function saveCategory(){
    const f=$("#categoryForm");if(!f.reportValidity())return;const fd=new FormData(f),id=f.dataset.id;
    const d={name:fd.get("name"),slug:fd.get("slug"),description:fd.get("description"),icon:fd.get("icon")||"ti-box",color:fd.get("color"),specFields:String(fd.get("specFields")||"").split("\n").map(x=>x.trim()).filter(Boolean)};
    if(id)Object.assign(category(id),d);else db.categories.push({id:uid("cat"),...d});
    if(await persist("Đã lưu danh mục")){closeModal();render();}
  }
  function openLocationForm(id=null){
    if(!requireWrite())return;const l=id?loc(id):null;
    const body=`<form id="locationForm" data-id="${id||""}"><div class="field"><label>Tên vị trí *</label><input name="name" required value="${esc(l?.name||"")}" placeholder="VD: Hộp 05"></div><div class="form-grid"><div class="field"><label>Loại vị trí</label><select name="kind">${["Tủ","Ngăn","Hộp","Khay","Kệ"].map(x=>`<option ${l?.kind===x?"selected":""}>${x}</option>`).join("")}</select></div><div class="field"><label>Vị trí cha</label><select name="parentId"><option value="">Vị trí gốc</option>${db.locations.filter(x=>x.id!==id).map(x=>`<option value="${x.id}" ${l?.parentId===x.id?"selected":""}>${esc(locPath(x.id))}</option>`).join("")}</select></div></div><div class="field"><label>Mô tả</label><textarea name="description">${esc(l?.description||"")}</textarea></div></form>`;
    modal(l?"Sửa vị trí":"Thêm vị trí lưu trữ","Tạo cấu trúc tủ → ngăn → hộp → khay.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="save-location">Lưu vị trí</button>`);
  }
  async function saveLocation(){
    const f=$("#locationForm");if(!f.reportValidity())return;const fd=new FormData(f),id=f.dataset.id,d={name:fd.get("name"),kind:fd.get("kind"),parentId:fd.get("parentId")||null,description:fd.get("description")};
    if(id)Object.assign(loc(id),d);else db.locations.push({id:uid("loc"),...d});
    if(await persist("Đã lưu vị trí")){closeModal();render();}
  }
  function openProjectForm(id=null){
    if(!requireWrite())return;
    const p=id?project(id):null;
    const links=(p?.links||[]).map(x=>`${x.label} | ${x.url} | ${x.visibility==="public"?"public":"internal"}`).join("\n");
    const coverPreview=safeGitHubBomUrl(p?.coverUrl);
    const body=`<form id="projectForm" class="editor-form" data-id="${id||""}">
      <div class="editor-intro"><span class="editor-intro-icon">${icon("ti-folders")}</span><div><small>PROJECT WORKSPACE</small><strong>${p?"Cập nhật dự án":"Thiết lập dự án mới"}</strong><p>Quản lý thông tin nội bộ, nội dung giới thiệu và tài liệu tại cùng một nơi.</p></div><span class="editor-state-chip">${p?"ĐANG CHỈNH SỬA":"BẢN NHÁP"}</span></div>
      <details class="editor-section" open><summary><span class="editor-section-icon">${icon("ti-clipboard-list")}</span><span class="editor-section-copy"><strong>Thông tin dự án</strong><small>Tên, trạng thái và tiến độ nội bộ</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        <div class="form-grid"><div class="field"><label>Tên dự án <b>*</b></label><input name="name" required value="${esc(p?.name||"")}" placeholder="VD: Bộ điều khiển ESP32"></div><div class="field"><label>Trạng thái nội bộ</label><select name="status">${["Đang thực hiện","Tạm dừng","Hoàn thành"].map(x=>`<option ${p?.status===x?"selected":""}>${x}</option>`).join("")}</select></div></div>
        <div class="field"><label>Mô tả nội bộ</label><textarea name="description" rows="3" placeholder="Ghi chú mục tiêu, phạm vi và tiến độ thực hiện...">${esc(p?.description||"")}</textarea></div>
        <div class="field editor-progress-field"><label>Tiến độ nội bộ</label><div class="editor-progress-input"><input name="progress" type="number" min="0" max="100" value="${Number(p?.progress||0)}"><span>%</span></div><small class="helper">Thông tin này chỉ dành cho workspace, không hiển thị với khách.</small></div>
      </div></details>
      <details class="editor-section" open><summary><span class="editor-section-icon editor-section-public">${icon("ti-world")}</span><span class="editor-section-copy"><strong>Hiển thị trên Portfolio</strong><small>Nội dung khách truy cập có thể xem công khai</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        <label class="editor-toggle editor-toggle-featured"><input type="checkbox" name="publicVisible" ${p?.publicVisible===true?"checked":""}><span class="editor-toggle-ui"></span><span class="editor-toggle-copy"><strong>Công khai dự án này</strong><small>Bật để đưa dự án lên trang Portfolio. Dữ liệu nội bộ và số liệu kho không được công khai.</small></span></label>
        <div class="field"><label>Tên hiển thị</label><input name="publicTitle" value="${esc(p?.publicTitle||"")}" placeholder="Để trống để sử dụng tên dự án"></div>
        <div class="field"><label>Mô tả giới thiệu</label><textarea name="publicDescription" rows="4" placeholder="Mô tả bài toán, giải pháp, chức năng nổi bật và kết quả...">${esc(p?.publicDescription||"")}</textarea><small class="helper">Nên viết 2–4 câu, tập trung vào sản phẩm thực tế và vai trò kỹ thuật.</small></div>\n         <div class="form-grid"><div class="field"><label>Vai trò của bạn</label><input name="publicRole" value="${esc(p?.publicRole||"")}" placeholder="Thiết kế phần cứng / Firmware / Tích hợp hệ thống"></div><div class="field"><label>Loại dự án</label><input name="publicCategory" value="${esc(p?.publicCategory||"")}" placeholder="Embedded · IoT · Automation"></div></div>\n         <div class="field"><label>Bài toán / mục tiêu</label><textarea name="publicChallenge" rows="2" placeholder="Dự án giải quyết vấn đề gì?">${esc(p?.publicChallenge||"")}</textarea></div>\n         <div class="field"><label>Giải pháp kỹ thuật</label><textarea name="publicSolution" rows="3" placeholder="Kiến trúc, thiết kế và cách triển khai...">${esc(p?.publicSolution||"")}</textarea></div>\n         <div class="field"><label>Kết quả / điểm nổi bật</label><textarea name="publicOutcome" rows="2" placeholder="Kết quả đã đạt được, trạng thái thực tế hoặc bài học...">${esc(p?.publicOutcome||"")}</textarea></div>
        <div class="form-grid"><div class="field"><label>Ảnh bìa dự án · URL HTTPS</label><input name="coverUrl" type="url" value="${esc(p?.coverUrl||"")}" placeholder="https://.../cover.jpg"><small class="helper">Nên dùng ảnh ngang tỷ lệ 16:9.</small><div class="editor-cover-preview" id="projectCoverPreview">${coverPreview?`<img src="${esc(coverPreview)}" alt="Xem trước ảnh bìa">`:`<span><i class="ti ti-photo"></i> Dán URL để xem trước ảnh bìa</span>`}</div></div><div class="field"><label>Năm thực hiện</label><input name="publicYear" value="${esc(p?.publicYear||"")}" placeholder="2026"></div></div>
        <div class="field"><label>Công nghệ / kỹ năng</label><input name="technologies" value="${esc((p?.technologies||[]).join(", "))}" placeholder="ESP32, Altium Designer, PCB, IoT"><small class="helper">Phân cách bằng dấu phẩy. Mỗi mục sẽ hiển thị thành một thẻ.</small></div>
      </div></details>
      <details class="editor-section"><summary><span class="editor-section-icon editor-section-share">${icon("ti-share-3")}</span><span class="editor-section-copy"><strong>BOM & quyền truy cập</strong><small>Thiết lập quyền xem tài liệu BOM</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        <div class="field"><label>Link BOM · tùy chọn</label><input name="bomUrl" type="url" value="${esc(p?.bomUrl||"")}" placeholder="https://github.com/.../BOM"></div>
        <div class="editor-toggle-grid"><label class="editor-toggle"><input type="checkbox" name="shareBom" ${p?.shareBom?"checked":""}><span class="editor-toggle-ui"></span><span class="editor-toggle-copy"><strong>Chia sẻ cho thành viên</strong><small>Chỉ tài khoản được cấp quyền dự án mới xem được.</small></span></label><label class="editor-toggle"><input type="checkbox" name="shareBomPublic" ${p?.shareBomPublic?"checked":""}><span class="editor-toggle-ui"></span><span class="editor-toggle-copy"><strong>Công khai link BOM</strong><small>Hiển thị link BOM trên Portfolio khách.</small></span></label></div>
      </div></details>
      <details class="editor-section"><summary><span class="editor-section-icon editor-section-files">${icon("ti-paperclip")}</span><span class="editor-section-copy"><strong>Tài liệu & liên kết</strong><small>Sơ đồ, ảnh render, file thiết kế và tài liệu tham khảo</small></span><i class="ti ti-chevron-down editor-chevron"></i></summary><div class="editor-section-body">
        <div class="field"><label>Danh sách tài liệu</label><textarea name="projectLinks" rows="5" placeholder="Sơ đồ nguyên lý | https://github.com/.../schematic.pdf | internal&#10;Ảnh render | https://.../render.png | public">${esc(links)}</textarea><small class="helper">Mỗi dòng theo mẫu: Tên hiển thị | URL HTTPS | public hoặc internal. Link internal chỉ dùng trong workspace; public được phép xuất hiện trên Portfolio.</small></div>
      </div></details>
    </form>`;
    modal(p?"Sửa dự án":"Tạo dự án mới","Biên tập nội dung theo từng nhóm. Chỉ phần được bật công khai mới xuất hiện trên Portfolio.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="save-project">${icon("ti-device-floppy")} Lưu dự án</button>`,true);
  }
  async function saveProject(){
    const f=$("#projectForm");if(!f.reportValidity())return;const fd=new FormData(f),id=f.dataset.id;
    const bomUrl=String(fd.get("bomUrl")||"").trim(),coverUrl=String(fd.get("coverUrl")||"").trim(),lines=String(fd.get("projectLinks")||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean),links=[];
    if(bomUrl&&!/^https:\/\//i.test(bomUrl)){toast("Link BOM không hợp lệ","Chỉ chấp nhận URL HTTPS.","error");return;}
    if(coverUrl&&!/^https:\/\//i.test(coverUrl)){toast("Ảnh bìa không hợp lệ","Chỉ chấp nhận URL HTTPS.","error");return;}
    for(const line of lines){const parts=line.split("|").map(x=>x.trim());if(parts.length<2||!/^https:\/\//i.test(parts[1])){toast("Liên kết không hợp lệ",line,"error");return;}links.push({id:uid("lnk"),label:parts[0]||"Tài liệu",url:parts[1],visibility:(parts[2]||"internal").toLowerCase()==="public"?"public":"internal",type:"Tài liệu"});}
    const d={name:fd.get("name"),description:fd.get("description"),status:fd.get("status"),updatedAt:now(),progress:Math.max(0,Math.min(100,Number(fd.get("progress")||0))),bomUrl,shareBom:fd.get("shareBom")==="on",shareBomPublic:fd.get("shareBomPublic")==="on",links,publicVisible:fd.get("publicVisible")==="on",publicTitle:String(fd.get("publicTitle")||"").trim(),publicDescription:String(fd.get("publicDescription")||"").trim(),publicRole:String(fd.get("publicRole")||"").trim(),publicCategory:String(fd.get("publicCategory")||"").trim(),publicChallenge:String(fd.get("publicChallenge")||"").trim(),publicSolution:String(fd.get("publicSolution")||"").trim(),publicOutcome:String(fd.get("publicOutcome")||"").trim(),coverUrl,publicYear:String(fd.get("publicYear")||"").trim(),technologies:String(fd.get("technologies")||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,12)};
    if(id)Object.assign(project(id),d);else db.projects.push({id:uid("prj"),...d,color:COLORS[db.projects.length%COLORS.length]});
    if(await persist("Đã lưu dự án")){closeModal();render();}
  }
  function openBom(id){
    const p=project(id);if(!p)return;
    const items=db.bom.filter(x=>x.projectId===id);
    const body=`<div class="detail-hero"><div class="project-icon">${icon("ti-folders")}</div><div style="flex:1"><h3>${esc(p.name)}</h3><p>${esc(p.description||"")}</p></div><span class="tag tag-blue">${items.length} dòng BOM</span></div>
      <div class="table-scroll"><table class="data-table" style="min-width:550px"><thead><tr><th>Linh kiện</th><th>Nhu cầu</th><th>Tồn kho</th><th>Trạng thái</th><th></th></tr></thead><tbody>${items.map(b=>{const c=component(b.componentId),available=qty(b.componentId);return `<tr><td><div class="part-name">${esc(c?.name||"Linh kiện đã xóa")}</div><div class="part-code">${esc(c?.code||"")}</div></td><td>${fmt(b.requiredQty)}</td><td>${fmt(available)}</td><td>${available>=b.requiredQty?`<span class="tag tag-green">Đủ</span>`:`<span class="tag tag-orange">Thiếu ${fmt(b.requiredQty-available)}</span>`}</td><td>${can("manageBom")?`<button class="row-action" data-action="remove-bom" data-id="${b.id}">${icon("ti-trash")}</button>`:""}</td></tr>`}).join("")||`<tr><td colspan="5"><div class="empty-state">BOM chưa có linh kiện</div></td></tr>`}</tbody></table></div>
      <div class="field" style="margin-top:12px"><label>Ghi chú BOM</label><span class="helper">BOM chỉ mô tả nhu cầu. Số lượng kho chỉ thay đổi khi chọn thao tác sử dụng / xuất theo BOM.</span></div>`;
    const bomLink=safeGitHubBomUrl(p.bomUrl);const foot=`<button class="btn" data-action="close">Đóng</button>${bomLink?`<a class="btn btn-primary" href="${esc(bomLink)}" target="_blank" rel="noopener noreferrer">${icon("ti-brand-github")} Mở file BOM trên GitHub</a>`:""}${can("manageBom")?`<button class="btn" data-action="add-bom" data-id="${id}">${icon("ti-plus")} Thêm dòng BOM</button>`:""}${can("consumeBom")?`<button class="btn btn-primary" data-action="consume-bom" data-id="${id}">${icon("ti-package-export")} Ghi nhận sử dụng BOM</button>`:""}`;
    modal("Bill of Materials","Danh sách linh kiện cần cho dự án.",body,foot,true);
  }
  function openBomAdd(projectId){
    if(!requireWrite())return;
    const body=`<form id="bomForm" data-project="${projectId}"><div class="field"><label>Linh kiện *</label><select name="componentId" required>${activeComponents().map(c=>`<option value="${c.id}">${esc(c.code)} — ${esc(c.name)} (tồn ${qty(c.id)})</option>`).join("")}</select></div><div class="form-grid"><div class="field"><label>Số lượng cần *</label><input name="requiredQty" type="number" min="1" step="1" value="1" required></div><div class="field"><label>Ghi chú</label><input name="note" placeholder="Vị trí trên PCB..."></div></div></form>`;
    modal("Thêm linh kiện vào BOM","Khai báo nhu cầu vật tư cho dự án.",body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="save-bom">Thêm vào BOM</button>`);
  }
  async function saveBom(){
    const f=$("#bomForm");if(!f.reportValidity())return;const fd=new FormData(f);
    db.bom.push({id:uid("bom"),projectId:f.dataset.project,componentId:fd.get("componentId"),requiredQty:Number(fd.get("requiredQty")),note:fd.get("note")});
    if(await persist("Đã cập nhật BOM")){const p=f.dataset.project;closeModal();openBom(p);}
  }
  async function removeBom(id){
    if(!requireWrite())return;const b=db.bom.find(x=>x.id===id);if(!b)return;db.bom=db.bom.filter(x=>x.id!==id);
    if(await persist("Đã xóa dòng BOM")){const p=b.projectId;closeModal();openBom(p);}
  }
  function consumeBom(projectId){
    const p=project(projectId),items=db.bom.filter(x=>x.projectId===projectId);
    if(!items.length){toast("BOM trống","Thêm linh kiện trước khi ghi nhận.","error");return;}
    const shortage=items.filter(b=>qty(b.componentId)<b.requiredQty);
    if(shortage.length){toast("Không đủ tồn kho",`${shortage.length} dòng BOM đang thiếu linh kiện.`,"error");return;}
    const body=`<p class="page-subtitle">Hệ thống sẽ giảm số lượng theo BOM. Chọn vị trí nguồn cho từng linh kiện trước khi xác nhận.</p><form id="consumeForm" data-project="${projectId}">${items.map(b=>{const c=component(b.componentId);const options=stockRows(c.id).filter(s=>s.quantity>0).map(s=>`<option value="${s.locationId}">${esc(locPath(s.locationId))} (${s.quantity})</option>`).join("");return `<div class="form-grid"><div class="field"><label>${esc(c.name)} · cần ${b.requiredQty} ${esc(c.unit)}</label><select name="loc_${b.id}" required>${options}</select></div><div class="field"><label>Số lượng sử dụng</label><input type="number" name="qty_${b.id}" min="1" max="${qty(c.id)}" value="${b.requiredQty}" required></div></div>`}).join("")}</form>`;
    modal("Ghi nhận sử dụng BOM",p.name,body,`<button class="btn" data-action="close">Hủy</button><button class="btn btn-primary" data-action="confirm-consume">${icon("ti-check")} Xác nhận sử dụng</button>`,true);
  }
  async function confirmConsume(){
    const f=$("#consumeForm");if(!f.reportValidity())return;const fd=new FormData(f),pid=f.dataset.project;
    for(const b of db.bom.filter(x=>x.projectId===pid)){
      const c=component(b.componentId),locId=fd.get("loc_"+b.id),n=Number(fd.get("qty_"+b.id)),s=db.stock.find(x=>x.componentId===c.id&&x.locationId===locId);
      if(!s||n>s.quantity){toast("Tồn kho thay đổi","Hãy tải lại BOM và kiểm tra lại.","error");return;}
    }
    for(const b of db.bom.filter(x=>x.projectId===pid)){
      const c=component(b.componentId),locId=fd.get("loc_"+b.id),n=Number(fd.get("qty_"+b.id)),s=db.stock.find(x=>x.componentId===c.id&&x.locationId===locId),before=s.quantity;
      s.quantity-=n;db.adjustments.push({id:uid("adj"),componentId:c.id,locationId:locId,type:"decrease",before,change:-n,after:s.quantity,reason:"Sử dụng cho dự án",projectId:pid,note:"Ghi nhận sử dụng từ BOM",createdAt:now(),user:"Quản trị viên"});
    }
    if(await persist("Đã ghi nhận sử dụng BOM")){closeModal();render();}
  }
  async function applyCount(){
    if(!requireWrite())return;
    const inputs=$$(".count-input");let changed=0;
    for(const input of inputs){
      const s=db.stock.find(x=>x.id===input.dataset.count);if(!s)continue;
      const actual=Number(input.value);if(!Number.isInteger(actual)||actual<0){toast("Số lượng không hợp lệ","Kiểm tra các ô số lượng thực tế.","error");return;}
      const before=s.quantity;if(actual===before)continue;
      const c=component(s.componentId);s.quantity=actual;
      db.adjustments.push({id:uid("adj"),componentId:c.id,locationId:s.locationId,type:"set",before,change:actual-before,after:actual,reason:"Kiểm kê thực tế",projectId:"",note:"Cập nhật từ phiếu kiểm kê hàng loạt",createdAt:now(),user:"Quản trị viên"});changed++;
    }
    if(!changed){toast("Không có chênh lệch","Không có dòng nào cần điều chỉnh.","info");return;}
    if(await persist("Đã hoàn tất kiểm kê"))render();
  }
  function openLabel(id){
    const c=component(id);if(!c)return;
    const base=(db.settings.publicBaseUrl||"").trim().replace(/\/+$/,"");
    const payload=base?`${base}/?component=${encodeURIComponent(id)}`:`THIEN-COMPONENT|${c.code}`;
    const body=`<div class="label-print" id="printLabel"><div class="label-content"><div><h3>${esc(c.name)}</h3><p><b>${esc(c.code)}</b></p><p>${esc(c.value||"")} · ${esc(c.package||"")}</p><p>${esc(locPath(stockRows(id)[0]?.locationId))}</p></div><div id="qrCanvas"></div></div></div><p class="helper" style="text-align:center;margin-top:10px">QR payload: ${esc(payload)}</p><div class="field"><label>Kích thước tem</label><select id="labelSize"><option value="small">50 × 25 mm (gợi ý)</option><option value="medium">70 × 35 mm</option><option value="large">90 × 50 mm</option></select></div>`;
    modal("Thiết kế tem linh kiện","Tạo QR và in nhãn dán cho hộp hoặc khay.",body,`<button class="btn" data-action="close">Đóng</button><button class="btn btn-primary" data-action="print-label">${icon("ti-printer")} In tem</button>`);
    if(window.QRCode)QRCode.toCanvas(document.createElement("canvas"),payload,{width:88,margin:1},(err,canvas)=>{if(!err)$("#qrCanvas").appendChild(canvas);});
    else $("#qrCanvas").textContent="QR library chưa tải";
    $("#labelSize").addEventListener("change",e=>{$("#printLabel").style.width=e.target.value==="small"?"260px":e.target.value==="medium"?"320px":"390px";});
  }
  function openScanner(){
    modal("Quét mã QR","Cho phép camera để quét tem linh kiện.",`<div id="reader" class="scan-frame"></div><p class="helper" style="margin-top:10px">QR do THIÊN ENGINEERING HUB tạo sẽ mở trực tiếp trang chi tiết linh kiện. Nếu QR chứa mã nội bộ, hệ thống cũng sẽ tìm theo mã.</p>`,`<button class="btn" data-action="close">Đóng</button>`);
    if(window.Html5Qrcode){
      scanner=new Html5Qrcode("reader");
      scanner.start({facingMode:"environment"},{fps:10,qrbox:{width:220,height:220}},text=>{
        let id=null;try{const u=new URL(text);id=u.searchParams.get("component");}catch(e){}
        if(!id&&text.startsWith("THIEN-COMPONENT|")){const code=text.split("|")[1];id=componentByCode(code)?.id;}
        if(!id)id=componentByCode(text)?.id;
        if(id){stopScanner();closeModal();viewComponent(id);}else toast("Không nhận diện được QR","Mã không thuộc THIÊN ENGINEERING HUB.","error");
      }).catch(e=>toast("Không mở được camera",String(e),"error"));
    }else toast("Thiếu thư viện QR scanner","Kiểm tra kết nối Internet để tải thư viện.","error");
  }
  function componentByCode(code){return db.components.find(c=>c.code===code||c.mpn===code);}
  function printLabel(){window.print();}
  function backup(){ThienStore.exportBackup(db);toast("Đã tạo bản backup","File JSON đã được tải xuống.");}
  async function restore(file){
    try{if(!requireWrite())return;if(!confirm("Khôi phục sẽ thay thế toàn bộ dữ liệu hiện tại. Tiếp tục?"))return;db=await ThienStore.importBackup(file);render();toast("Khôi phục thành công","Dữ liệu V2 đã được nạp.");}
    catch(e){toast("Không thể khôi phục",e.message,"error");}
  }
  async function connectRepo(){
    const caps=ThienStore.getCapabilities();
    if(!caps.directoryPicker || !caps.secureContext){
      let title="Trình duyệt chưa cho phép truy cập thư mục";
      let message="";
      if(caps.isBrave && !caps.directoryPicker){
        message=`Brave đang tắt File System Access API. Đây là lý do nút Kết nối repository không mở cửa sổ chọn thư mục.\n\nCách 1 (khuyến nghị): mở website bằng Google Chrome hoặc Microsoft Edge.\n\nCách 2: trên Brave, nhập brave://flags/#file-system-access-api vào thanh địa chỉ, chuyển File System Access API sang Enabled, nhấn Relaunch để khởi động lại Brave.\n\nSau đó quay lại website và nhấn Kết nối repository.`;
      }else if(!caps.secureContext){
        message="Trang đang mở trực tiếp bằng file:// hoặc một nguồn không an toàn. Hãy mở website bằng GitHub Pages (HTTPS) hoặc localhost rồi thử lại.";
      }else{
        message="Trình duyệt không hỗ trợ showDirectoryPicker(). Hãy dùng phiên bản mới của Google Chrome hoặc Microsoft Edge.";
      }
      modal(title,"Không phải lỗi dữ liệu hay thao tác của mày.",`<div class="sync-panel"><i class="ti ti-alert-triangle"></i><div><strong>Không thể mở hộp thoại chọn thư mục</strong><p style="white-space:pre-line">${esc(message)}</p></div></div>`,`<button class="btn btn-primary" data-action="close">Đã hiểu</button>`,true);
      return;
    }
    try{
      const result=await ThienStore.connectRepository();
      db=result.data;mode=result.mode;render();
      toast("Đã kết nối repository","Ứng dụng đang đọc và ghi trực tiếp các file JSON.");
    }catch(e){
      if(e.name!=="AbortError"){
        modal("Không thể kết nối repository","Kiểm tra thông tin bên dưới.",`<div class="sync-panel"><i class="ti ti-alert-circle"></i><div><strong>Lỗi kết nối</strong><p>${esc(e.message||String(e))}</p></div></div>`,`<button class="btn btn-primary" data-action="close">Đóng</button>`);
      }
    }
  }
  async function refreshData(){
    try{const r=await ThienStore.refresh();db=r.data;mode=r.mode;render();toast("Đã tải dữ liệu mới","Đã tải dữ liệu mới nhất từ máy chủ.");}
    catch(e){toast("Không thể tải dữ liệu",e.message,"error");}
  }
  async function saveSettings(){
    if(!requireWrite())return;
    db.settings.workspaceName=$("#workspaceName").value.trim()||"THIÊN ENGINEERING HUB";
    db.settings.lowStockDefault=Math.max(0,Number($("#lowStockDefault").value||0));
    db.settings.publicBaseUrl=$("#publicBaseUrl").value.trim();
    if(currentUser?.role==="admin"){
      const urlFields=["portfolioContactUrl","portfolioAvatarUrl","portfolioHeroImageUrl","portfolioGithubUrl","portfolioLinkedinUrl","portfolioResumeUrl"];
      for(const key of urlFields){
        const el=$("#"+key),value=el?.value.trim()||"";
        if(value&&!safeGitHubBomUrl(value)){toast("Liên kết không hợp lệ",key+" chỉ chấp nhận URL HTTPS.","error");return;}
        db.settings[key]=value?safeGitHubBomUrl(value):"";
      }
      const email=$("#portfolioEmail")?.value.trim()||"";
      if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){toast("Email không hợp lệ","Kiểm tra lại địa chỉ email liên hệ.","error");return;}
      db.settings.portfolioEmail=email;
      db.settings.portfolioEnabled=$("#portfolioEnabled")?.checked===true;
      const textFields=["portfolioName","portfolioRole","portfolioLocation","portfolioHeadline","portfolioIntro","portfolioAboutTitle","portfolioAbout","portfolioSkills","portfolioHighlights","portfolioExperience","portfolioEducation","portfolioCertifications","portfolioCtaTitle","portfolioCtaText"];
      for(const key of textFields){const el=$("#"+key);db.settings[key]=el?.value.trim()||"";}
    }
    if(await persist("Đã lưu cài đặt")){updateBrand();render();}
  }
  function toggleTheme(){
    const dark=document.documentElement.dataset.theme!=="dark";
    document.documentElement.dataset.theme=dark?"dark":"light";
    localStorage.setItem("thien-v2-theme",dark?"dark":"light");
    $("#themeToggle").innerHTML=icon(dark?"ti-sun":"ti-moon");
  }

  async function toggleFavorite(id){
    if(!requireWrite())return;const c=component(id);c.favorite=!c.favorite;
    if(await persist(c.favorite?"Đã ghim yêu thích":"Đã bỏ ghim"))render();
  }
  async function saveReverseAdjustment(id){
    if(!requireWrite())return;const a=db.adjustments.find(x=>x.id===id);if(!a||a.reversedBy)return;if(!component(a.componentId)){toast("Không thể đảo ngược","Linh kiện đã bị xóa khỏi kho; lịch sử được giữ để tra cứu.","error");return;}
    if(!confirm("Tạo bản ghi đảo ngược cho điều chỉnh này?"))return;
    if(a.type==="transfer"){
      const src=db.stock.find(s=>s.componentId===a.componentId&&s.locationId===a.toLocationId),dst=db.stock.find(s=>s.componentId===a.componentId&&s.locationId===a.fromLocationId);
      if(!src||src.quantity<a.transferQty){toast("Không thể đảo ngược","Vị trí đích không còn đủ số lượng.","error");return;}
      src.quantity-=a.transferQty;const target=dst||ensureStock(a.componentId,a.fromLocationId);target.quantity+=a.transferQty;
      const rev={id:uid("adj"),componentId:a.componentId,type:"transfer",change:0,transferQty:a.transferQty,fromLocationId:a.toLocationId,toLocationId:a.fromLocationId,reason:"Đảo ngược điều chỉnh",note:"Đảo ngược bản ghi "+a.id,createdAt:now(),user:"Quản trị viên",reversalOf:a.id};a.reversedBy=rev.id;db.adjustments.push(rev);
    }else{
      const s=db.stock.find(x=>x.componentId===a.componentId&&x.locationId===a.locationId);if(!s){toast("Không tìm thấy tồn kho","Không thể đảo ngược.","error");return;}
      const before=s.quantity,after=before-Number(a.change||0);if(after<0){toast("Không thể đảo ngược","Số lượng hiện tại không đủ.","error");return;}
      s.quantity=after;const rev={id:uid("adj"),componentId:a.componentId,locationId:a.locationId,type:"set",before,change:after-before,after,reason:"Đảo ngược điều chỉnh",note:"Đảo ngược bản ghi "+a.id,createdAt:now(),user:"Quản trị viên",reversalOf:a.id};a.reversedBy=rev.id;db.adjustments.push(rev);
    }
    if(await persist("Đã tạo bản ghi đảo ngược"))render();
  }

  document.addEventListener("click",e=>{
    const nav=e.target.closest("[data-page]");if(nav){setPage(nav.dataset.page);return;}
    const action=e.target.closest("[data-action]");
    if(action){
      const a=action.dataset.action,id=action.dataset.id;
      const required=ACTION_PERMISSION[a];if(required&&!can(required)){toast("Không đủ quyền","Admin chưa cấp quyền thực hiện thao tác này.","error");return;}
      switch(a){
        case "close":closeModal();break;
        case "goto-count":setPage("count");break;
        case "goto-locations":setPage("locations");closeModal();break;
        case "reverse-adjustment":saveReverseAdjustment(id);break;
        case "quick-adjust":quickAdjust(id,Number(action.dataset.delta||1));break;
        case "commit-quick-adjust":commitQuickAdjust(Number(action.dataset.delta||1));break;
        case "delete-component":closeModal();askDeleteComponent(id);break;
        case "confirm-delete-component":confirmDeleteComponent(id);break;
        case "delete-category":askDeleteCategory(id);break;
        case "confirm-delete-category":confirmDeleteCategory(id);break;
        case "delete-location":askDeleteLocation(id);break;
        case "confirm-delete-location":confirmDeleteLocation(id);break;
        case "delete-project":askDeleteProject(id);break;
        case "confirm-delete-project":confirmDeleteProject(id);break;
        case "clear-component-field":{
          const field=action.dataset.field;
          if(["datasheet","footprint","symbol","model3d"].includes(field)){const input=$(`#componentForm [name="${field}"]`);if(input)input.value="";}
          break;
        }
        case "remove-component-image":{
          const form=$("#componentForm"),hidden=form?.elements.removedImages;if(!form||!hidden)break;
          const idx=Number(action.dataset.index),removed=String(hidden.value||"").split(",").filter(Boolean);
          if(!removed.includes(String(idx)))removed.push(String(idx));hidden.value=removed.join(",");
          const row=$(`[data-image-row="${idx}"]`);row?.classList.add("is-removed");action.disabled=true;break;
        }
        case "reset-layout":uiPrefs={...UI_DEFAULTS};saveUiPrefs();render();toast("Đã khôi phục bố cục","Giao diện trở về kích thước mặc định.");break;
        case "add-component":openComponentForm();break;
        case "ai-import-components":openAiImportModal();break;
        case "analyze-ai-import":analyzeComponentSource();break;
        case "confirm-ai-import":{
          if(action.disabled)break;
          action.disabled=true;action.classList.add("is-loading");
          confirmAiImport().catch(error=>toast("Không thể xác nhận nhập kho",error?.message||"Đã xảy ra lỗi khi xử lý dữ liệu.","error")).finally(()=>{if(action.isConnected){action.disabled=false;action.classList.remove("is-loading");}});
          break;
        }
        case "choose-ai-datasheet":{const input=$("#aiDatasheet-"+action.dataset.row);if(input)input.value=action.dataset.url||"";break;}
        case "edit-component":closeModal();openComponentForm(id);break;
        case "save-component":saveComponent();break;
        case "adjust":closeModal();openAdjustment(id);break;
        case "save-adjustment":saveAdjustment();break;
        case "view-component":closeModal();viewComponent(id);break;
        case "favorite":toggleFavorite(id);break;
        case "label":closeModal();openLabel(id);break;
        case "scan":openScanner();break;
        case "view-table":viewMode="table";render();break;
        case "view-grid":viewMode="grid";render();break;
        case "bulk-delete-components":bulkDeleteComponents();break;
        case "create-user":createUser();break;
        case "configure-new-user-permissions":openUserPermissions();break;
        case "edit-user-permissions":openUserPermissions(id);break;
        case "save-user-permissions":saveUserPermissions(id);break;
        case "reload-admin-data":loadAdminData();break;
        case "toggle-user":toggleUser(id,action.dataset.active==="1");break;
        case "reset-user-password":askResetUser(id);break;
        case "save-user-reset":saveUserReset(id);break;
        case "delete-user":deleteUser(id);break;
        case "revoke-session":revokeSession(id);break;
        case "migrate-legacy-files":migrateLegacyFiles();break;
        case "add-category":openCategoryForm();break;
        case "edit-category":openCategoryForm(id);break;
        case "select-category-icon":{
          const name=action.dataset.icon,label=action.dataset.label||name;
          const value=$("#categoryIconValue"),preview=$("#categoryIconPreview"),nameEl=$("#categoryIconName"),labelEl=$("#categoryIconLabel");
          if(value)value.value=name;
          if(preview)preview.innerHTML=icon(name);
          if(nameEl)nameEl.textContent=name;
          if(labelEl)labelEl.textContent=label;
          $$("#categoryIconGrid .category-icon-option").forEach(x=>x.classList.toggle("selected",x===action));
          break;
        }
        case "save-category":saveCategory();break;
        case "add-location":openLocationForm();break;
        case "edit-location":openLocationForm(id);break;
        case "save-location":saveLocation();break;
        case "add-project":openProjectForm();break;
        case "edit-project":openProjectForm(id);break;
        case "save-project":saveProject();break;
        case "open-bom":openBom(id);break;
        case "project-details":openProjectDetails(id);break;
        case "add-bom":openBomAdd(id);break;
        case "save-bom":saveBom();break;
        case "remove-bom":removeBom(id);break;
        case "consume-bom":consumeBom(id);break;
        case "confirm-consume":confirmConsume();break;
        case "apply-count":applyCount();break;
        case "connect-repo":connectRepo();break;
        case "refresh-data":refreshData();break;
        case "backup":backup();break;
        case "restore":$("#restoreFile").click();break;
        case "save-settings":saveSettings();break;
        case "theme":toggleTheme();break;
        case "print-label":printLabel();break;
      }
      return;
    }
    const adjustType=e.target.closest("[data-adjust-type]");
    if(adjustType){
      activeAdjust=adjustType.dataset.adjustType;
      $$(".adjust-type").forEach(x=>x.classList.toggle("selected",x===adjustType));
      const transfer=activeAdjust==="transfer";$("#adjustSingle").classList.toggle("hidden",transfer);$("#adjustTransfer").classList.toggle("hidden",!transfer);$("#adjustProjectField").classList.toggle("hidden",transfer||$("#adjustReason").value!=="Sử dụng cho dự án");
      updateAdjustPreview($("#adjustForm").dataset.id);return;
    }
    const view=e.target.closest("[data-view]");
    if(view&&!e.target.closest("button,input,a,select,label")){viewComponent(view.dataset.view);return;}
    const select=e.target.closest("[data-select]");
    if(select){select.checked?selected.add(select.dataset.select):selected.delete(select.dataset.select);render();return;}
    if(e.target.closest("[data-backdrop]")===e.target)closeModal();
  });
  document.addEventListener("submit",e=>{e.preventDefault();});
  document.addEventListener("input",e=>{
    if(e.target.name==="coverUrl"){const preview=$("#projectCoverPreview"),url=safeGitHubBomUrl(e.target.value);if(preview)preview.innerHTML=url?`<img src="${esc(url)}" alt="Xem trước ảnh bìa">`:`<span><i class="ti ti-photo"></i> Dán URL HTTPS hợp lệ để xem trước</span>`;}
    if(e.target.id==="categoryIconSearch"){
      const q=e.target.value.trim().toLocaleLowerCase("vi");let visible=0;
      $$("#categoryIconGrid .category-icon-option").forEach(btn=>{const match=(btn.dataset.icon+" "+btn.dataset.label).toLocaleLowerCase("vi").includes(q);btn.hidden=!match;if(match)visible++;});
      const empty=$("#categoryIconEmpty"),count=$("#categoryIconCount");if(empty)empty.hidden=visible!==0;
      if(count)count.textContent=q?`${visible}/${CATEGORY_ICON_OPTIONS.length} biểu tượng`:`${CATEGORY_ICON_OPTIONS.length} biểu tượng`;
    }
    if(e.target.id==="categoryColor"){
      const preview=$("#categoryIconPreview");if(preview){preview.style.color=e.target.value;preview.style.background=e.target.value+"20";}
    }
    if(e.target.id==="uiZoom"){uiPrefs.zoom=Number(e.target.value);applyUiPrefs();$("#uiZoomValue").textContent=uiPrefs.zoom+"%";}
    if(e.target.id==="fontSize"){uiPrefs.fontSize=Number(e.target.value);applyUiPrefs();$("#fontSizeValue").textContent=uiPrefs.fontSize+"%";}
    if(e.target.id==="sidebarWidth"){uiPrefs.sidebar=Number(e.target.value);applyUiPrefs();$("#sidebarWidthValue").textContent=uiPrefs.sidebar+"px";}
    if(e.target.id==="contentWidth"){uiPrefs.content=Number(e.target.value);applyUiPrefs();$("#contentWidthValue").textContent=uiPrefs.content+"px";}
    if(e.target.id==="componentSearch"){search=e.target.value;const pos=e.target.selectionStart;render();const input=$("#componentSearch");input?.focus();input?.setSelectionRange(pos,pos);}
    if(e.target.classList.contains("count-input")){const s=db.stock.find(x=>x.id===e.target.dataset.count);const diff=Number(e.target.value)-Number(s?.quantity||0);const tag=$("#diff-"+e.target.dataset.count);if(tag){tag.textContent=(diff>0?"+":"")+fmt(diff);tag.className="tag "+(diff>0?"tag-green":diff<0?"tag-red":"tag-gray");}}
    if(e.target.id==="globalSearch"){search=e.target.value;if(search){setPage("components");$("#componentSearch").value=search;$("#componentSearch").focus();}}
  });
  document.addEventListener("change",e=>{
    if(["uiZoom","fontSize","sidebarWidth","contentWidth","fontFamily"].includes(e.target.id)){
      if(e.target.id==="fontFamily")uiPrefs.fontFamily=e.target.value;
      saveUiPrefs();
    }
    if(e.target.id==="tableDensity"){uiPrefs.density=e.target.value;saveUiPrefs();}
    if(e.target.id==="categoryFilter"){categoryFilter=e.target.value;render();}
    if(e.target.id==="locationFilter"){locationFilter=e.target.value;render();}
    if(e.target.id==="stockFilter"){stockFilter=e.target.value;render();}
    if(e.target.id==="historyFilter"){historyFilter=e.target.value;render();}
    if(e.target.id==="selectAll"){$$("[data-select]").forEach(x=>{x.checked=e.target.checked;x.checked?selected.add(x.dataset.select):selected.delete(x.dataset.select);});render();}
    if(e.target.id==="restoreFile"&&e.target.files[0]){restore(e.target.files[0]);e.target.value="";}
    if(e.target.matches("[data-ai-action]")){const row=e.target.closest("[data-ai-row]"),wrap=row?.querySelector("[data-ai-existing-wrap]");if(wrap)wrap.hidden=e.target.value!=="stock";row?.classList.toggle("is-skipped",e.target.value==="skip");}
  });
  function openSidebar(){$("#sidebar").classList.add("open");$("#sidebarScrim").classList.add("show");}
  function closeSidebar(){$("#sidebar").classList.remove("open");$("#sidebarScrim").classList.remove("show");}
  $("#openSidebar").addEventListener("click",openSidebar);$("#closeSidebar").addEventListener("click",closeSidebar);$("#sidebarScrim").addEventListener("click",closeSidebar);
  const sidebarResize=$("#sidebarResize");
  if(sidebarResize){
    sidebarResize.addEventListener("pointerdown",e=>{
      if(window.innerWidth<=760)return;
      e.preventDefault();const move=ev=>{uiPrefs.sidebar=Math.max(210,Math.min(360,ev.clientX));applyUiPrefs();};
      const up=()=>{window.removeEventListener("pointermove",move);saveUiPrefs();};
      window.addEventListener("pointermove",move);window.addEventListener("pointerup",up,{once:true});
    });
  }
  $("#themeToggle").addEventListener("click",toggleTheme);$("#refreshData").addEventListener("click",refreshData);
  $("#logoutButton").addEventListener("click",()=>{if(confirm("Đăng xuất khỏi THIÊN ENGINEERING HUB trên thiết bị này?"))ThienAuth.logout();});
  $("#helpButton").addEventListener("click",()=>modal("Hướng dẫn sử dụng V9","Tài khoản + Cloudflare D1/R2",`<div class="activity-list">
    <div class="activity-item"><div class="activity-icon blue">${icon("ti-folder-open")}</div><div class="activity-copy"><strong>Máy chính: khởi tạo quản trị viên</strong><span>Nhập mã BOOTSTRAP_SECRET chỉ một lần, tạo tài khoản admin rồi dùng mục Tài khoản & thiết bị để cấp tài khoản khác.</span></div></div>
    <div class="activity-item"><div class="activity-icon green">${icon("ti-adjustments")}</div><div class="activity-copy"><strong>Quản lý số lượng</strong><span>Điều chỉnh tăng, giảm, đặt lại hoặc chuyển vị trí. Mỗi thay đổi được lưu trong nhật ký kho trên D1.</span></div></div>
    <div class="activity-item"><div class="activity-icon cyan">${icon("ti-list-check")}</div><div class="activity-copy"><strong>BOM dự án</strong><span>Khai báo nhu cầu. Chỉ khi xác nhận sử dụng BOM thì tồn kho mới giảm.</span></div></div>
    <div class="activity-item"><div class="activity-icon purple">${icon("ti-brand-github")}</div><div class="activity-copy"><strong>Thiết bị đã cấp tài khoản</strong><span>Đăng nhập bằng tài khoản do quản trị viên tạo. Phiên đăng nhập được giữ tối đa 30 ngày nếu chọn ghi nhớ thiết bị.</span></div></div>
    <div class="activity-item"><div class="activity-icon orange">${icon("ti-shield-lock")}</div><div class="activity-copy"><strong>Repository mã nguồn public</strong><span>Chỉ mã nguồn được công khai. Dữ liệu JSON lưu trong D1 và file kỹ thuật lưu trong R2; không đưa các dữ liệu này vào repository.</span></div></div>
  </div>`,`<button class="btn btn-primary" data-action="close">Đã hiểu</button>`,true));
  document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#globalSearch").focus();}if(e.key==="Escape")closeModal();});
  const theme=localStorage.getItem("thien-v2-theme");if(theme){document.documentElement.dataset.theme=theme;$("#themeToggle").innerHTML=icon(theme==="dark"?"ti-sun":"ti-moon");}
  const params=new URLSearchParams(location.search);
  async function bootWorkspace(){
    try{
      currentUser=ThienAuth.user;
      const result=await ThienStore.init();db=result.data;mode=result.mode;
      render();
      if(currentUser?.role==="admin")loadAdminData();
      if(params.get("component")){const c=component(params.get("component"));if(c)setTimeout(()=>viewComponent(c.id),250);}
      if("serviceWorker" in navigator && location.protocol!=="file:"){navigator.serviceWorker.register("./service-worker.js").catch(()=>{});}
    }catch(e){db={components:[],stock:[],categories:[],locations:[],projects:[],bom:[],adjustments:[],settings:{workspaceName:"THIEN COMPONENTS",lowStockDefault:3,publicBaseUrl:""}};mode="locked";toast("Không tải được dữ liệu",e.message,"error");}
  }
  async function boot(){const state=await ThienAuth.init();if(state.authenticated){currentUser=state.user;await bootWorkspace();}}
  window.addEventListener("thien-authenticated",async e=>{currentUser=e.detail.user;await bootWorkspace();});
  boot();
})();