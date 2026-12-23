/* ---- UI 문구 (페이지 언어에 따라) ---- */
var PF_JA = (document.documentElement.lang || '').toLowerCase().indexOf('ja') === 0;
var PF_T = PF_JA ? {
  close:'閉じる', zoom:'拡大表示', swipe:'← 横にスワイプして表示 →'
} : {
  close:'닫기', zoom:'확대 보기', swipe:'← 옆으로 밀어서 보기 →'
};

(function(){
  /* ---- 스크롤 위치 복원 ----
     목록(index)에서 다른 페이지로 갈 때 위치와 펼친 아코디언을 저장하고,
     브레드크럼 등 링크로 돌아와도 그 자리로 복원한다.
     (브라우저 뒤로가기는 브라우저가 자체 복원) */
  (function(){
    var p=location.pathname, isIndex = p.endsWith('/') || /(^|\/)index\.html?$/.test(p);
    if(!isIndex) return;
    var KEY='pf2-scroll:' + location.pathname.replace(/[^\/]*$/, ''), html=document.documentElement;
    var details=function(){ return [].slice.call(document.querySelectorAll('details')); };

    function restore(state){
      var prev=html.style.scrollBehavior;
      html.style.scrollBehavior='auto';
      window.scrollTo(0, state.y||0);
      setTimeout(function(){ html.style.scrollBehavior=prev||''; }, 80);
    }
    try{
      var raw=sessionStorage.getItem(KEY);
      // 주소에 목적지(#direction 등)가 있으면 그곳이 우선 — 저장 위치는 버림
      if(raw!==null && location.hash){ sessionStorage.removeItem(KEY); raw=null; }
      if(raw!==null){
        sessionStorage.removeItem(KEY);
        var st; try{ st=JSON.parse(raw); }catch(e){ st={y:parseInt(raw,10)||0}; }
        if(typeof st==='number') st={y:st};
        if(st.open) details().forEach(function(d,i){ d.open = st.open.indexOf(i)>=0; });
        if('scrollRestoration' in history) history.scrollRestoration='manual';
        restore(st);
        // 웹폰트·이미지 로드 후 줄 높이가 바뀌면 한 번 더 맞춤
        window.addEventListener('load', function(){ restore(st); }, {once:true});
        if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ restore(st); });
      }
    }catch(e){}

    function save(){
      try{
        var open=[]; details().forEach(function(d,i){ if(d.open) open.push(i); });
        sessionStorage.setItem(KEY, JSON.stringify({y:Math.round(window.scrollY||0), open:open}));
      }catch(e){}
    }
    document.addEventListener('click', function(e){
      var a=e.target.closest && e.target.closest('a[href]');
      if(!a) return;
      var h=a.getAttribute('href')||'';
      if(!h || h.charAt(0)==='#' || /^(https?:|mailto:|tel:)/.test(h)) return;
      save();
    });
    // 뒤로가기(bfcache)로 돌아온 경우 남은 저장값을 비워, 나중에 엉뚱한 위치로 가지 않게
    window.addEventListener('pageshow', function(e){
      if(e.persisted){ try{ sessionStorage.removeItem(KEY); }catch(_){} }
    });
  })();

  /* ---- 검증 라인 순차 등장 ---- */
  var checks=[].slice.call(document.querySelectorAll('.check'));
  if(checks.length && 'IntersectionObserver' in window &&
     !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(!e.isIntersecting) return;
        var group=[].slice.call(e.target.parentNode.children);
        var i=group.indexOf(e.target);
        setTimeout(function(){ e.target.classList.add('in'); }, Math.min(i,8)*70);
        io.unobserve(e.target);
      });
    }, {rootMargin:'0px 0px -12% 0px', threshold:.15});
    checks.forEach(function(c){ io.observe(c); });
  } else {
    checks.forEach(function(c){ c.classList.add('in'); });
  }

  /* ---- scroll spy ---- */
  var links=[].slice.call(document.querySelectorAll('.menu a[href^="#"]'));
  if(!links.length) return;
  var map={};
  links.forEach(function(a){
    var el=document.querySelector(a.getAttribute('href'));
    if(el) map[el.id]=a;
  });
  var t=Object.keys(map).map(function(id){ return document.getElementById(id); });
  if(!('IntersectionObserver' in window) || !t.length) return;
  var io2=new IntersectionObserver(function(es){
    es.forEach(function(e){
      if(e.isIntersecting){
        links.forEach(function(a){ a.classList.remove('on'); });
        map[e.target.id].classList.add('on');
      }
    });
  }, {rootMargin:'-70px 0px -66% 0px', threshold:0});
  t.forEach(function(x){ io2.observe(x); });
})();

/* ==========================================================
   Lightbox — 사진·영상을 누르면 확대, 다시 누르면 닫힘
   문서 전체에서 위임 처리
   ========================================================== */
(function(){
  var lb = null, last = null;

  function build(){
    lb = document.createElement('div');
    lb.className = 'zoom';
    lb.setAttribute('role','dialog');
    lb.setAttribute('aria-modal','true');
    lb.setAttribute('aria-label', PF_T.zoom);
    lb.innerHTML = '<button type="button" class="x" aria-label="' + PF_T.close + '">✕</button>' +
                   '<div class="media"></div><div class="cap"></div>' +
                   '<div class="hint">' + PF_T.swipe + '</div>';
    document.body.appendChild(lb);
    lb.addEventListener('click', function(e){
      // 영상 컨트롤바를 누른 경우는 닫지 않음
      if(e.target.tagName === 'VIDEO' && e.offsetY > e.target.clientHeight - 48) return;
      close();
    });
  }

  function open(el){
    if(!lb) build();
    last = document.activeElement;
    var media = lb.querySelector('.media'), fig = el.closest('figure');
    var cap = fig && fig.querySelector('figcaption');
    media.innerHTML = '';
    var node;
    if(el.tagName === 'VIDEO'){
      node = document.createElement('video');
      node.src = el.currentSrc || el.src;
      node.muted = true; node.loop = true; node.autoplay = true;
      node.playsInline = true; node.controls = true;
      try{ node.currentTime = el.currentTime || 0; }catch(e){}
      if(el.poster) node.poster = el.poster;
    } else {
      node = document.createElement('img');
      node.src = el.currentSrc || el.src;
      node.alt = el.alt || '';
    }
    media.appendChild(node);
    lb.querySelector('.cap').textContent = cap ? cap.textContent.trim() : '';
    // 휴대폰에서 가로로 긴 사진은 옆으로 밀어서 보게
    function fit(){
      var w = node.naturalWidth || el.naturalWidth || 0, h = node.naturalHeight || el.naturalHeight || 1;
      lb.classList.toggle('wide', node.tagName === 'IMG' && w / h > 1.25 && w > window.innerWidth && window.innerWidth <= 640);
    }
    fit();
    node.addEventListener('load', fit);   // 아직 덜 불러온 사진도 크기를 안 뒤에 다시 판단
    lb.classList.add('on');
    lb.scrollTop = 0; lb.scrollLeft = 0;
    document.body.classList.add('zoom-open');
    lb.querySelector('.x').focus();
  }

  function close(){
    if(!lb || !lb.classList.contains('on')) return;
    lb.classList.remove('on');
    var v = lb.querySelector('video'); if(v) v.pause();
    lb.querySelector('.media').innerHTML = '';
    document.body.classList.remove('zoom-open');
    if(last && last.focus) last.focus();
  }

  document.addEventListener('click', function(e){
    var t = e.target;
    if(!t || !t.closest) return;
    var el = t.closest('.shot img, .demo video');
    if(!el || (lb && lb.contains(el))) return;
    e.preventDefault(); e.stopPropagation();
    open(el);
  });

  // ESC로 확대 보기 닫기
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && lb && lb.classList.contains('on')){
      e.stopImmediatePropagation(); e.preventDefault(); close();
    }
  }, true);
})();

/* 좁은 화면: 상단 CASE 메뉴에서 현재 페이지가 잘리지 않게 가운데로 */
(function(){
  var on = document.querySelector('.nav .menu a.on'), m = on && on.parentElement;
  if(!m) return;
  function center(){
    if(m.scrollWidth <= m.clientWidth) return;
    var a = on.getBoundingClientRect(), b = m.getBoundingClientRect();
    m.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }
  center();
  window.addEventListener('load', center);
})();
