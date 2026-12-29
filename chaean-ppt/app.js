/* 채안이의 꼬마 PPT 스튜디오 — app.js (v20261229c)
   - 탭1: 내 슬라이드 만들기 (진짜 PPT 기능 + 레벨 1~5 퀘스트)
   - 탭2: 구글 프레젠테이션 실전 미션 (8단계 도장)
   - 탭3: 아이콘 보물찾기 (30문제 풀 · 10문제 가볍게 / 전체 30문제 마스터 도전 + 아이콘 도감)
*/
(function () {
  'use strict';

  var W = 960, H = 540;
  var LS_STATE = 'chaean_ppt_state_v1';
  var LS_SOUND = 'chaean_ppt_sound_v1';
  var LS_QUIZ = 'chaean_ppt_quiz_best_v2';
  var LS_GOOGLE = 'chaean_ppt_google_missions_v1';
  var MAX_SLIDES = 10;
  var MAX_UNDO = 30;
  var TEXT_PLACEHOLDER = '여기에 글자를 써 보세요!';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function newId() { return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ───────────────────────── 데이터 ───────────────────────── */
  // 첫 번째가 기본 배경(흰색). 실제 PPT/구글 프레젠테이션처럼 새 슬라이드는 흰색에서 시작!
  var BACKGROUNDS = [
    { id: 'white', name: '흰색 (기본)', css: '#FFFFFF', sw: '#FFFFFF', pptx: 'FFFFFF' },
    { id: 'sun', name: '햇살 노랑', css: 'linear-gradient(160deg,#FFF4C9 0%,#FFE08F 100%)', sw: 'linear-gradient(160deg,#FFF0B0,#FFD562)', pptx: 'FFE8A0' },
    { id: 'peach', name: '복숭아', css: 'linear-gradient(160deg,#FFE4D8 0%,#FFC1AE 100%)', sw: 'linear-gradient(160deg,#FFD6C7,#FFA98F)', pptx: 'FFD2C2' },
    { id: 'mint', name: '민트', css: 'linear-gradient(160deg,#E0F9EE 0%,#B5EFDA 100%)', sw: 'linear-gradient(160deg,#CFF5E6,#8FE3C5)', pptx: 'CFF5E6' },
    { id: 'sky', name: '하늘', css: 'linear-gradient(160deg,#E1F2FF 0%,#BCE1FF 100%)', sw: 'linear-gradient(160deg,#D2EBFF,#98CCFA)', pptx: 'D2EBFF' },
    { id: 'pink', name: '분홍', css: 'linear-gradient(160deg,#FFE4F0 0%,#FFC3DF 100%)', sw: 'linear-gradient(160deg,#FFD5E9,#FFA6CE)', pptx: 'FFD5E9' },
    { id: 'lav', name: '라벤더', css: 'linear-gradient(160deg,#EEE7FF 0%,#D4C6FF 100%)', sw: 'linear-gradient(160deg,#E2D8FF,#C0ACFF)', pptx: 'E2D8FF' },
    { id: 'dots', name: '땡땡이', css: 'radial-gradient(circle, #FFCF66 3.2px, transparent 3.9px) 0 0 / 36px 36px, #FFF9E6', sw: 'radial-gradient(circle, #FFC94D 2.2px, transparent 2.8px) 0 0 / 8px 8px, #FFF9E6', pptx: 'FFF3D0' }
  ];

  var TEXT_COLORS = ['#5A3718', '#E0533C', '#1E8F73', '#2E6FD6', '#8A4BD1', '#FFFFFF'];
  var SHAPE_FILLS = ['#FFD43B', '#FF8A66', '#57C9A0', '#7CC3F5', '#C3A6FF', '#FF9EC2'];
  var SHAPE_STROKES = ['#4A3320', '#C24E2C', '#1E8F73', '#2E6FD6', '#6B4BC2', '#FFFFFF'];
  var SHAPE_KINDS = [
    { id: 'rect', name: '네모', w: 220, h: 140 },
    { id: 'circle', name: '동그라미', w: 150, h: 150 },
    { id: 'triangle', name: '세모', w: 170, h: 150 },
    { id: 'bubble', name: '말풍선', w: 240, h: 150 },
    { id: 'arrow', name: '화살표', w: 220, h: 130 }
  ];
  var FONTS = {
    jua: { name: '주아 (동글동글)', css: "'Jua', 'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif", pptx: 'Jua' },
    sans: { name: '고딕 (깔끔)', css: "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif", pptx: 'Noto Sans KR' },
    serif: { name: '명조 (책 글씨)', css: "'Noto Serif KR', 'Batang', Georgia, serif", pptx: 'Noto Serif KR' }
  };
  var ANIM_LABELS = { none: '없음', fade: '서서히 나타나기', fly: '위로 날아오기', bounce: '통통 튀기' };
  var ICON_SVG = {
    alignLeft: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="14" y="22" width="72" height="9" rx="4.5" fill="#4A3320"/><rect x="14" y="39" width="46" height="9" rx="4.5" fill="#FF9A6B"/><rect x="14" y="56" width="62" height="9" rx="4.5" fill="#4A3320"/><rect x="14" y="73" width="36" height="9" rx="4.5" fill="#FF9A6B"/><rect x="8" y="14" width="5" height="72" rx="2.5" fill="#57C9A0"/></svg>'
  };

  function bgById(id) {
    for (var i = 0; i < BACKGROUNDS.length; i++) if (BACKGROUNDS[i].id === id) return BACKGROUNDS[i];
    return BACKGROUNDS[0];
  }
  function shapeById(id) {
    for (var i = 0; i < SHAPE_KINDS.length; i++) if (SHAPE_KINDS[i].id === id) return SHAPE_KINDS[i];
    return SHAPE_KINDS[0];
  }
  function shapeSvg(kind, fill, stroke) {
    var st = 'stroke="' + stroke + '" stroke-width="4" stroke-linejoin="round" vector-effect="non-scaling-stroke"';
    var svg = '';
    if (kind === 'circle') svg = '<ellipse cx="50" cy="50" rx="47" ry="47" fill="' + fill + '" ' + st + '/>';
    else if (kind === 'triangle') svg = '<path d="M50 5 L96 94 L4 94 Z" fill="' + fill + '" ' + st + '/>';
    else if (kind === 'bubble') svg = '<path d="M14 6 H86 Q96 6 96 16 V64 Q96 74 86 74 H46 L26 96 Q30 84 29 74 H14 Q4 74 4 64 V16 Q4 6 14 6 Z" fill="' + fill + '" ' + st + '/>';
    else if (kind === 'arrow') svg = '<path d="M4 36 H60 V10 L97 50 L60 90 V64 H4 Z" fill="' + fill + '" ' + st + '/>';
    else svg = '<rect x="3" y="3" width="94" height="94" rx="10" fill="' + fill + '" ' + st + '/>';
    return '<svg viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + svg + '</svg>';
  }

  var STICKERS = {
    chick: {
      name: '병아리',
      svg: '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<ellipse cx="60" cy="110" rx="30" ry="5.5" fill="#E9A53D" opacity=".18"/>' +
        '<path d="M42 100 L36 112 M42 100 L42 112 M42 100 L48 112" stroke="#F28A2E" stroke-width="4.2" stroke-linecap="round" fill="none"/>' +
        '<path d="M78 100 L72 112 M78 100 L78 112 M78 100 L84 112" stroke="#F28A2E" stroke-width="4.2" stroke-linecap="round" fill="none"/>' +
        '<path d="M51 34 q2 -11 9 -7 q3 -9 10 2" fill="none" stroke="#E2A61B" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<ellipse cx="60" cy="67" rx="40" ry="37" fill="#FFD84D" stroke="#E2A61B" stroke-width="4"/>' +
        '<ellipse cx="27" cy="74" rx="11" ry="17" fill="#FFCE3A" stroke="#E2A61B" stroke-width="3.6" transform="rotate(20 27 74)"/>' +
        '<ellipse cx="93" cy="74" rx="11" ry="17" fill="#FFCE3A" stroke="#E2A61B" stroke-width="3.6" transform="rotate(-20 93 74)"/>' +
        '<circle cx="46" cy="63" r="5.6" fill="#4A3320"/><circle cx="74" cy="63" r="5.6" fill="#4A3320"/>' +
        '<circle cx="44.2" cy="61" r="1.9" fill="#fff"/><circle cx="72.2" cy="61" r="1.9" fill="#fff"/>' +
        '<ellipse cx="36" cy="75" rx="7.5" ry="4.6" fill="#FFA696" opacity=".8"/><ellipse cx="84" cy="75" rx="7.5" ry="4.6" fill="#FFA696" opacity=".8"/>' +
        '<path d="M60 67 L50 75 L60 85 L70 75 Z" fill="#F5842B" stroke="#D96A15" stroke-width="3.2" stroke-linejoin="round"/>' +
        '</svg>'
    },
    sheep: {
      name: '양',
      svg: '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<ellipse cx="60" cy="110" rx="34" ry="5.5" fill="#8FA2B5" opacity=".18"/>' +
        '<rect x="37" y="84" width="10" height="24" rx="5" fill="#57576A"/><rect x="73" y="84" width="10" height="24" rx="5" fill="#57576A"/>' +
        '<g fill="#C7D3DE" stroke="#C7D3DE" stroke-width="9"><circle cx="34" cy="68" r="16"/><circle cx="49" cy="49" r="17"/><circle cx="72" cy="49" r="17"/><circle cx="87" cy="68" r="16"/><circle cx="60" cy="74" r="20"/></g>' +
        '<g fill="#FFFFFF"><circle cx="34" cy="68" r="16"/><circle cx="49" cy="49" r="17"/><circle cx="72" cy="49" r="17"/><circle cx="87" cy="68" r="16"/><circle cx="60" cy="74" r="20"/></g>' +
        '<ellipse cx="33" cy="63" rx="10" ry="5.5" fill="#F3D1B4" stroke="#C9A98C" stroke-width="3" transform="rotate(-22 33 63)"/>' +
        '<ellipse cx="87" cy="63" rx="10" ry="5.5" fill="#F3D1B4" stroke="#C9A98C" stroke-width="3" transform="rotate(22 87 63)"/>' +
        '<ellipse cx="60" cy="65" rx="22" ry="19.5" fill="#F9E7D4" stroke="#C9A98C" stroke-width="3.4"/>' +
        '<circle cx="49" cy="48" r="8.5" fill="#fff" stroke="#C7D3DE" stroke-width="3"/><circle cx="60" cy="44" r="9.5" fill="#fff" stroke="#C7D3DE" stroke-width="3"/><circle cx="71" cy="48" r="8.5" fill="#fff" stroke="#C7D3DE" stroke-width="3"/>' +
        '<circle cx="51" cy="65" r="4.2" fill="#4A3320"/><circle cx="69" cy="65" r="4.2" fill="#4A3320"/>' +
        '<circle cx="49.6" cy="63.6" r="1.4" fill="#fff"/><circle cx="67.6" cy="63.6" r="1.4" fill="#fff"/>' +
        '<ellipse cx="42" cy="73" rx="5.5" ry="3.4" fill="#FFB3A5" opacity=".85"/><ellipse cx="78" cy="73" rx="5.5" ry="3.4" fill="#FFB3A5" opacity=".85"/>' +
        '<path d="M56 71 q4 -3 8 0 q-1 5 -4 5 q-3 0 -4 -5z" fill="#8A6A55"/>' +
        '<path d="M60 76 q0 4 5 4 M60 76 q0 4 -5 4" stroke="#8A6A55" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '</svg>'
    },
    star: {
      name: '별',
      svg: '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M60 18 L72 47 L103 50 L80 70 L87 100 L60 84 L33 100 L40 70 L17 50 L48 47 Z" fill="#FFD43B" stroke="#E8A100" stroke-width="4.6" stroke-linejoin="round"/>' +
        '<circle cx="50" cy="60" r="4.2" fill="#5A3B00"/><circle cx="70" cy="60" r="4.2" fill="#5A3B00"/>' +
        '<circle cx="48.5" cy="58.5" r="1.4" fill="#fff"/><circle cx="68.5" cy="58.5" r="1.4" fill="#fff"/>' +
        '<ellipse cx="42" cy="68" rx="5.5" ry="3.4" fill="#FF9F80" opacity=".85"/><ellipse cx="78" cy="68" rx="5.5" ry="3.4" fill="#FF9F80" opacity=".85"/>' +
        '<path d="M54 69 q6 6 12 0" fill="none" stroke="#8A5A00" stroke-width="2.8" stroke-linecap="round"/>' +
        '<path d="M104 20 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#FFE066"/>' +
        '<path d="M14 86 l2.5 6.5 6.5 2.5 -6.5 2.5 -2.5 6.5 -2.5 -6.5 -6.5 -2.5 6.5 -2.5z" fill="#FFE066"/>' +
        '</svg>'
    },
    heart: {
      name: '하트',
      svg: '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M60 102 C24 78 13 54 24 37 C33 23 52 26 60 41 C68 26 87 23 96 37 C107 54 96 78 60 102 Z" fill="#FF7E93" stroke="#E0546D" stroke-width="4.6" stroke-linejoin="round"/>' +
        '<ellipse cx="42" cy="47" rx="10" ry="5.8" fill="#fff" opacity=".5" transform="rotate(-32 42 47)"/>' +
        '<circle cx="50" cy="62" r="4.2" fill="#5A1F2B"/><circle cx="70" cy="62" r="4.2" fill="#5A1F2B"/>' +
        '<circle cx="48.5" cy="60.5" r="1.4" fill="#fff"/><circle cx="68.5" cy="60.5" r="1.4" fill="#fff"/>' +
        '<ellipse cx="42" cy="71" rx="5.5" ry="3.4" fill="#FFC2CC" opacity=".9"/><ellipse cx="78" cy="71" rx="5.5" ry="3.4" fill="#FFC2CC" opacity=".9"/>' +
        '<path d="M54 70 q6 6 12 0" fill="none" stroke="#5A1F2B" stroke-width="2.8" stroke-linecap="round"/>' +
        '</svg>'
    },
    bubble: {
      name: '말풍선 스티커',
      svg: '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M34 18 H86 Q108 18 108 40 V60 Q108 82 86 82 H58 L34 104 Q39 94 38 82 H34 Q12 82 12 60 V40 Q12 18 34 18 Z" fill="#FFFFFF" stroke="#7C6BA8" stroke-width="4.6" stroke-linejoin="round"/>' +
        '<text x="60" y="60" text-anchor="middle" font-family="Jua, Noto Sans KR, sans-serif" font-size="30" fill="#FF7A59">안녕!</text>' +
        '<circle cx="95" cy="29" r="3" fill="#FFC53D"/><circle cx="24" cy="72" r="3" fill="#57C9A0"/>' +
        '</svg>'
    },
    arrow: {
      name: '화살표 스티커',
      svg: '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M14 96 C24 54 52 34 86 42" fill="none" stroke="#FF8A5B" stroke-width="13" stroke-linecap="round"/>' +
        '<path d="M78 18 L116 44 L76 68 Z" fill="#FF8A5B" stroke="#FF8A5B" stroke-width="6" stroke-linejoin="round"/>' +
        '<path d="M22 88 C32 58 54 44 78 46" fill="none" stroke="#FFD1B8" stroke-width="3" stroke-linecap="round" opacity=".85"/>' +
        '</svg>'
    }
  };
  var STICKER_KEYS = ['chick', 'sheep', 'star', 'heart', 'bubble', 'arrow'];

  /* ── 퀴즈 아이콘 그림 (30종) ── */
  var ICN = {
    bold: '<svg viewBox="0 0 100 100" aria-hidden="true"><text x="50" y="78" text-anchor="middle" font-family="Arial Black, Arial, Noto Sans KR, sans-serif" font-weight="900" font-size="76" fill="#4A3320">B</text></svg>',
    italic: '<svg viewBox="0 0 100 100" aria-hidden="true"><text x="54" y="76" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-weight="700" font-style="italic" font-size="72" fill="#4A3320">I</text></svg>',
    underline: '<svg viewBox="0 0 100 100" aria-hidden="true"><text x="50" y="62" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="60" fill="#4A3320">U</text><rect x="24" y="72" width="52" height="9" rx="4.5" fill="#4A3320"/></svg>',
    textColor: '<svg viewBox="0 0 100 100" aria-hidden="true"><text x="50" y="68" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="60" fill="#4A3320">A</text><rect x="18" y="78" width="64" height="11" rx="5.5" fill="#FF7A59"/></svg>',
    highlight: '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-8 50 50)"><rect x="8" y="40" width="84" height="24" rx="9" fill="#FFE45C"/><rect x="16" y="26" width="52" height="9" rx="4.5" fill="#D8C5AA"/><rect x="16" y="47" width="44" height="11" rx="5.5" fill="#4A3320"/><rect x="16" y="70" width="60" height="9" rx="4.5" fill="#D8C5AA"/></g></svg>',
    fontSize: '<svg viewBox="0 0 100 100" aria-hidden="true"><text x="36" y="82" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="56" fill="#4A3320">A</text><path d="M76 16 V36 M66 26 H86" stroke="#FF7A59" stroke-width="8" stroke-linecap="round"/><path d="M66 78 H86" stroke="#3D8BD9" stroke-width="8" stroke-linecap="round"/></svg>',
    alignLeft: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="14" y="22" width="72" height="9" rx="4.5" fill="#4A3320"/><rect x="14" y="39" width="46" height="9" rx="4.5" fill="#FF9A6B"/><rect x="14" y="56" width="62" height="9" rx="4.5" fill="#4A3320"/><rect x="14" y="73" width="36" height="9" rx="4.5" fill="#FF9A6B"/><rect x="8" y="14" width="5" height="72" rx="2.5" fill="#57C9A0"/></svg>',
    alignCenter: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="14" y="22" width="72" height="9" rx="4.5" fill="#4A3320"/><rect x="27" y="39" width="46" height="9" rx="4.5" fill="#FF9A6B"/><rect x="19" y="56" width="62" height="9" rx="4.5" fill="#4A3320"/><rect x="32" y="73" width="36" height="9" rx="4.5" fill="#FF9A6B"/><rect x="47.5" y="14" width="5" height="72" rx="2.5" fill="#57C9A0"/></svg>',
    alignRight: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="14" y="22" width="72" height="9" rx="4.5" fill="#4A3320"/><rect x="40" y="39" width="46" height="9" rx="4.5" fill="#FF9A6B"/><rect x="24" y="56" width="62" height="9" rx="4.5" fill="#4A3320"/><rect x="50" y="73" width="36" height="9" rx="4.5" fill="#FF9A6B"/><rect x="87" y="14" width="5" height="72" rx="2.5" fill="#57C9A0"/></svg>',
    bulletList: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="20" cy="26" r="7" fill="#FF7A59"/><circle cx="20" cy="50" r="7" fill="#FF7A59"/><circle cx="20" cy="74" r="7" fill="#FF7A59"/><rect x="36" y="21" width="52" height="10" rx="5" fill="#4A3320"/><rect x="36" y="45" width="44" height="10" rx="5" fill="#4A3320"/><rect x="36" y="69" width="52" height="10" rx="5" fill="#4A3320"/></svg>',
    numberList: '<svg viewBox="0 0 100 100" aria-hidden="true"><text x="18" y="35" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="23" fill="#FF7A59">1</text><text x="18" y="59" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="23" fill="#FF7A59">2</text><text x="18" y="83" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="23" fill="#FF7A59">3</text><rect x="36" y="20" width="52" height="10" rx="5" fill="#4A3320"/><rect x="36" y="44" width="44" height="10" rx="5" fill="#4A3320"/><rect x="36" y="68" width="52" height="10" rx="5" fill="#4A3320"/></svg>',
    lineSpacing: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="17" y="30" width="6" height="40" fill="#3D8BD9"/><path d="M20 14 L31 30 H9 Z" fill="#3D8BD9"/><path d="M20 86 L31 70 H9 Z" fill="#3D8BD9"/><rect x="40" y="22" width="48" height="9" rx="4.5" fill="#4A3320"/><rect x="40" y="46" width="48" height="9" rx="4.5" fill="#4A3320"/><rect x="40" y="70" width="48" height="9" rx="4.5" fill="#4A3320"/></svg>',
    textBox: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="12" y="22" width="76" height="50" rx="10" fill="#FFFBF0" stroke="#7C6BA8" stroke-width="4.4" stroke-dasharray="8 6"/><text x="45" y="60" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="42" fill="#4A3320">T</text><rect x="64" y="36" width="4.5" height="28" rx="2.2" fill="#FF7A59"/></svg>',
    picture: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="12" y="18" width="76" height="64" rx="10" fill="#DDF7EC"/><circle cx="34" cy="38" r="8" fill="#FFC53D"/><path d="M16 74 L40 46 L56 62 L68 50 L86 74 Z" fill="#57C9A0" stroke="#2E9E78" stroke-width="3" stroke-linejoin="round"/><rect x="12" y="18" width="76" height="64" rx="10" fill="none" stroke="#2E9E78" stroke-width="5"/></svg>',
    shapes: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="28" cy="30" r="16" fill="#FFC53D" stroke="#E8A100" stroke-width="4"/><rect x="50" y="14" width="34" height="34" rx="7" fill="#57C9A0" stroke="#2E9E78" stroke-width="4"/><path d="M45 59 L49.7 70.5 L62.1 71.4 L52.6 79.5 L55.6 91.6 L45 85 L34.4 91.6 L37.4 79.5 L27.9 71.4 L40.3 70.5 Z" fill="#FF8FB0" stroke="#E0547D" stroke-width="3.6" stroke-linejoin="round"/></svg>',
    lineArrow: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 78 L66 34" stroke="#3D8BD9" stroke-width="8" stroke-linecap="round"/><path d="M86 14 L78 38 L62 22 Z" fill="#3D8BD9" stroke="#3D8BD9" stroke-width="4" stroke-linejoin="round"/><circle cx="20" cy="80" r="9" fill="#FFC53D" stroke="#E8A100" stroke-width="3.5"/></svg>',
    table: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="14" y="18" width="72" height="64" rx="8" fill="#fff"/><path d="M14 26 Q14 18 22 18 H78 Q86 18 86 26 V42 H14 Z" fill="#FFE7B8"/><rect x="14" y="18" width="72" height="64" rx="8" fill="none" stroke="#7E6448" stroke-width="5"/><path d="M14 42 H86 M14 61 H86 M40 18 V82 M62 18 V82" stroke="#7E6448" stroke-width="4"/></svg>',
    fillColor: '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(28 46 44)"><path d="M24 22 Q46 2 68 22" fill="none" stroke="#2E6FD6" stroke-width="5" stroke-linecap="round"/><path d="M24 22 H68 L62 74 Q61 80 55 80 H37 Q31 80 30 74 Z" fill="#DDF1FF" stroke="#2E6FD6" stroke-width="6" stroke-linejoin="round"/><path d="M31 52 Q37 46 46 52 T61 52 L58 72 Q57 77 53 77 H39 Q35 77 34 72 Z" fill="#FF7A59"/><rect x="20" y="18" width="52" height="12" rx="6" fill="#FFFFFF" stroke="#2E6FD6" stroke-width="6"/></g><path d="M80 50 C80 50 92 66 92 74 A12 12 0 1 1 68 74 C68 66 80 50 80 50 Z" fill="#FF7A59" stroke="#E0533C" stroke-width="3.2" stroke-linejoin="round"/></svg>',
    borderColor: '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-40 50 50)"><rect x="40" y="6" width="20" height="12" rx="4" fill="#FF9EC2" stroke="#7E6448" stroke-width="3.6"/><rect x="40" y="18" width="20" height="44" fill="#FFD43B" stroke="#7E6448" stroke-width="3.6"/><path d="M40 62 H60 L50 86 Z" fill="#F3D9B1" stroke="#7E6448" stroke-width="3.6" stroke-linejoin="round"/><path d="M45.5 75 L54.5 75 L50 86 Z" fill="#4A3320"/></g><rect x="14" y="84" width="72" height="11" rx="5.5" fill="#3D8BD9"/></svg>',
    borderWeight: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="14" y="22" width="72" height="5" rx="2.5" fill="#4A3320"/><rect x="14" y="45" width="72" height="9" rx="4.5" fill="#4A3320"/><rect x="14" y="69" width="72" height="15" rx="7.5" fill="#4A3320"/></svg>',
    newSlide: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="12" y="18" width="62" height="46" rx="9" fill="#FFFDF7" stroke="#E3B25B" stroke-width="5"/><rect x="22" y="30" width="28" height="7" rx="3.5" fill="#FFD98A"/><rect x="22" y="43" width="40" height="6" rx="3" fill="#FFE7B8"/><circle cx="72" cy="66" r="20" fill="#57C9A0" stroke="#fff" stroke-width="5"/><path d="M72 56 v20 M62 66 h20" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>',
    background: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="8" y="14" width="58" height="24" rx="10" fill="#FFD43B" stroke="#D99A1E" stroke-width="5"/><path d="M27 17 V35 M47 17 V35" stroke="#E8B03A" stroke-width="4" stroke-linecap="round"/><path d="M66 26 H78 Q86 26 86 34 V50" fill="none" stroke="#7E6448" stroke-width="5" stroke-linecap="round"/><rect x="76" y="48" width="20" height="38" rx="9" fill="#FF7A59" stroke="#D24E2F" stroke-width="5"/><rect x="8" y="72" width="52" height="15" rx="7.5" fill="#FFE08F" stroke="#E8B03A" stroke-width="3.5"/></svg>',
    layout: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="10" y="18" width="80" height="64" rx="9" fill="#FFFFFF" stroke="#C9A46A" stroke-width="5"/><rect x="17" y="25" width="66" height="13" rx="4" fill="#FFD98A"/><rect x="17" y="43" width="31" height="32" rx="4" fill="#BEE7FF"/><rect x="53" y="43" width="30" height="32" rx="4" fill="#CFF5E6"/></svg>',
    theme: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 12 C26 12 10 29 10 50 C10 72 30 88 52 88 C60 88 64 82 60 76 C56 70 60 64 68 64 H78 C88 64 92 55 90 44 C86 26 70 12 50 12 Z" fill="#FFF3D6" stroke="#B9884A" stroke-width="4.6" stroke-linejoin="round"/><circle cx="32" cy="34" r="7" fill="#FF7A59"/><circle cx="52" cy="26" r="7" fill="#FFC53D"/><circle cx="71" cy="36" r="7" fill="#57C9A0"/><circle cx="79" cy="54" r="7" fill="#6BB8F0"/><circle cx="33" cy="58" r="7" fill="#B388F5"/><circle cx="45" cy="70" r="8" fill="#FFE2B8" stroke="#B9884A" stroke-width="3"/></svg>',
    animation: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M12 76 Q22 62 34 68" fill="none" stroke="#57C9A0" stroke-width="5" stroke-linecap="round" stroke-dasharray="8 7"/><path d="M18 50 Q30 36 44 44" fill="none" stroke="#6BB8F0" stroke-width="5" stroke-linecap="round" stroke-dasharray="8 7"/><path d="M58 14 L65 32 L84 34 L70 47 L74 66 L58 56 L42 66 L46 47 L32 34 L51 32 Z" fill="#FFD43B" stroke="#E8A100" stroke-width="4.4" stroke-linejoin="round"/><circle cx="52" cy="42" r="3.4" fill="#5A3B00"/><circle cx="64" cy="42" r="3.4" fill="#5A3B00"/><path d="M54 48 q4 4 8 0" fill="none" stroke="#8A5A00" stroke-width="2.6" stroke-linecap="round"/></svg>',
    undo: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M74 80 Q80 46 46 42" fill="none" stroke="#3D6FCF" stroke-width="11" stroke-linecap="round"/><path d="M52 20 L22 42 L52 64 Z" fill="#3D6FCF" stroke="#3D6FCF" stroke-width="5" stroke-linejoin="round"/></svg>',
    redo: '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(100 0) scale(-1 1)"><path d="M74 80 Q80 46 46 42" fill="none" stroke="#3D6FCF" stroke-width="11" stroke-linecap="round"/><path d="M52 20 L22 42 L52 64 Z" fill="#3D6FCF" stroke="#3D6FCF" stroke-width="5" stroke-linejoin="round"/></g></svg>',
    playShow: '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="10" y="16" width="80" height="54" rx="10" fill="#DDF1FF" stroke="#3D8BD9" stroke-width="5"/><path d="M40 30 L66 43 L40 56 Z" fill="#FF7A59" stroke="#FF7A59" stroke-width="4" stroke-linejoin="round"/><path d="M36 84 H64 M50 70 V84" stroke="#3D8BD9" stroke-width="6" stroke-linecap="round"/></svg>',
    link: '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-35 50 50)" fill="none" stroke="#3D8BD9" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M42 33 H30 Q14 33 14 50 Q14 67 30 67 H42"/><path d="M58 33 H70 Q86 33 86 50 Q86 67 70 67 H58"/><path d="M38 50 H62"/></g></svg>',
    share: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M37 44 L64 31 M37 56 L64 69" stroke="#7E6448" stroke-width="5" stroke-linecap="round"/><circle cx="26" cy="50" r="13" fill="#FF7A59" stroke="#D24E2F" stroke-width="4"/><circle cx="74" cy="26" r="12" fill="#57C9A0" stroke="#2E9E78" stroke-width="4"/><circle cx="74" cy="74" r="12" fill="#6BB8F0" stroke="#3D8BD9" stroke-width="4"/></svg>'
  };

  /* ── 아이콘 보물찾기 30문제 풀 ── */
  var QUIZ_POOL = [
    { id: 'bold', name: '굵게 (B)', q: '글자를 <b>진하고 굵게</b> 만들고 싶을 때 누르는 버튼은?', explain: 'B는 Bold(굵게)! <b>B</b> 버튼을 누르면 글자가 진하고 굵어져요.' },
    { id: 'italic', name: '기울임 (I)', q: '글자를 <b>살짝 비스듬하게(기울임꼴)</b> 만들려면?', explain: '비스듬히 기울어진 <b>I</b>는 Italic(기울임)! 이탤릭체라고 해요.' },
    { id: 'underline', name: '밑줄 (U)', q: '글자 <b>아래에 줄을 그어</b> 강조하려면?', explain: '<b>U</b>는 Underline(밑줄)! U 아래에 줄이 그어진 모양이에요.' },
    { id: 'textColor', name: '글자 색', q: '글자 자체의 <b>색깔</b>을 바꾸고 싶을 때 누르는 버튼은?', explain: '글자 <b>A</b> 밑에 색 막대가 있으면 <b>글자 색</b> 버튼! 막대 색이 글자에 칠해져요.', avoid: ['fontSize', 'highlight', 'borderColor'] },
    { id: 'highlight', name: '형광펜 (강조 색)', q: '중요한 글자를 <b>형광펜으로 칠한 것처럼</b> 환하게 강조하려면?', explain: '글자 위에 노란 <b>형광펜</b> 줄이 그어진 모양! 중요한 부분이 환하게 빛나요.', avoid: ['fillColor', 'textColor', 'borderColor'] },
    { id: 'fontSize', name: '글자 크기 (A+ / A−)', q: '글자를 <b>더 크게</b> 하거나 <b>더 작게</b> 바꾸고 싶을 때 누르는 버튼은?', explain: '<b>A</b> 옆에 <b>+</b>와 <b>−</b>가 있는 버튼! +는 더 크게, −는 더 작게예요.', avoid: ['textColor'] },
    { id: 'alignLeft', name: '왼쪽 정렬', q: '글자 줄을 <b>왼쪽에 딱 맞춰</b> 가지런히 정리하려면?', explain: '줄이 모두 왼쪽에 가지런한 <b>왼쪽 정렬</b>! 왼쪽에 초록 세로선이 있어요.' },
    { id: 'alignCenter', name: '가운데 정렬', q: '글자 줄을 <b>가운데</b>로 모으고 싶을 때 누르는 버튼은?', explain: '줄이 가운데에 모여 있는 모양이 <b>가운데 정렬</b>이에요!' },
    { id: 'alignRight', name: '오른쪽 정렬', q: '글자 줄을 <b>오른쪽 끝</b>에 딱 맞추려면?', explain: '줄이 오른쪽에 가지런한 <b>오른쪽 정렬</b>! 초록 세로선이 오른쪽에 있어요.' },
    { id: 'bulletList', name: '글머리 기호 목록', q: '줄마다 앞에 <b>• 점</b>이 붙는 목록을 만들려면?', explain: '동그란 <b>점</b>이 줄마다 앞에 붙는 글머리 기호 목록! 순서가 중요하지 않을 때 써요.' },
    { id: 'numberList', name: '번호 매기기 목록', q: '줄마다 앞에 <b>1, 2, 3 숫자</b>가 붙는 목록을 만들려면?', explain: '<b>1·2·3</b> 숫자가 차례대로 붙는 번호 매기기 목록! 순서가 중요할 때 써요.' },
    { id: 'lineSpacing', name: '줄 간격', q: '글자 <b>줄과 줄 사이의 간격</b>을 넓히거나 좁히려면?', explain: '줄 옆에 <b>위아래 화살표</b>가 있는 버튼이 줄 간격! 줄을 더 벌리거나 좁힐 수 있어요.', avoid: ['alignLeft', 'alignCenter', 'alignRight'] },
    { id: 'textBox', name: '텍스트 상자', q: '<b>글자 상자</b>를 넣어 글을 쓰려면?', explain: '점선 상자 안에 <b>T</b>가 있는 ‘텍스트 상자’를 누르면 글을 써요!' },
    { id: 'picture', name: '사진·이미지', q: '내 컴퓨터에 있는 <b>사진</b>을 슬라이드에 넣으려면?', explain: '해와 산이 그려진 액자 모양이 <b>사진·이미지</b> 아이콘! 슬라이드가 더 멋져져요.', avoid: ['layout'] },
    { id: 'shapes', name: '도형', q: '<b>동그라미·네모·별 도형</b>을 넣으려면?', explain: '동그라미·네모·별이 모여 있는 <b>도형</b> 버튼이에요!' },
    { id: 'lineArrow', name: '선·화살표', q: '슬라이드 위에 <b>화살표 선</b>을 그어 가리키고 싶을 때?', explain: '동그란 점에서 시작해 화살표로 끝나는 <b>선·화살표</b> 도구! 점과 점을 이어 선을 그어요.', avoid: ['undo', 'redo', 'playShow'] },
    { id: 'table', name: '표', q: '<b>시간표·비교표</b>를 만들 때 필요한 것은?', explain: '줄과 칸이 그려진 <b>표</b> 아이콘이에요. 칸을 누르면 글자를 쓸 수 있어요!', avoid: ['layout'] },
    { id: 'fillColor', name: '채우기 색 (페인트통)', q: '도형 <b>안쪽</b>을 색으로 꽉 채우고 싶을 때 쓰는 버튼은?', explain: '<b>페인트통</b>이 색을 쏟아내는 모양! 도형 안쪽에 색이 칠해져요.', avoid: ['highlight', 'borderColor', 'textColor'] },
    { id: 'borderColor', name: '테두리 색 (연필)', q: '도형의 <b>테두리 선 색</b>을 바꾸려면?', explain: '<b>연필</b> 아래에 색 막대가 있으면 테두리 색! 연필로 선을 따라 색을 칠해요.', avoid: ['fillColor', 'textColor', 'highlight'] },
    { id: 'borderWeight', name: '테두리 굵기', q: '도형 <b>테두리 선을 더 굵게</b> 바꾸려면?', explain: '맨 아래 선이 제일 굵은 <b>세 줄</b> 모양이 테두리 굵기! 선을 더 두껍게 할 수 있어요.', avoid: ['borderColor', 'underline'] },
    { id: 'newSlide', name: '새 슬라이드 추가', q: '슬라이드를 <b>한 장 더 추가</b>하려면?', explain: '<b>＋</b> 동그라미가 달린 ‘새 슬라이드’ 버튼이에요!', avoid: ['layout'] },
    { id: 'background', name: '배경 바꾸기 (롤러)', q: '슬라이드 뒤쪽 <b>배경</b>을 다른 색으로 칠하려면?', explain: '<b>롤러</b>로 벽을 칠하듯 슬라이드 뒤쪽 배경을 콜콜 바르는 버튼이에요!', avoid: ['theme', 'fillColor', 'highlight'] },
    { id: 'layout', name: '레이아웃', q: '슬라이드 칸을 <b>제목·두 칸처럼 나눈 모양</b>을 고르려면?', explain: '슬라이드를 <b>제목·두 칸</b>처럼 나눠 놓은 모양이 레이아웃! 제목만, 두 칸, 그림+글 등이 있어요.', avoid: ['table'] },
    { id: 'theme', name: '테마 (팔레트)', q: '슬라이드 전체의 <b>색·글꼴 디자인을 한 번에</b> 바꾸려면?', explain: '알록달록 <b>팔레트</b> 모양이 테마! 누르면 슬라이드가 예쁜 디자인으로 싹 바뀌어요.', avoid: ['background', 'highlight'] },
    { id: 'animation', name: '애니메이션', q: '글자가 <b>통통 튀며 나타나게</b> 움직임을 주려면?', explain: '꼬리를 흔들며 움직이는 <b>별</b> 모양이 애니메이션! 발표할 때 글자가 움직여요.', avoid: ['shapes'] },
    { id: 'undo', name: '되돌리기 (Undo)', q: '방금 한 걸 <b>되돌리기(Ctrl+Z)</b> 하려면?', explain: '왼쪽으로 도는 화살표가 <b>실행 취소(되돌리기)</b> 예요. Ctrl+Z!' },
    { id: 'redo', name: '다시 실행 (Redo)', q: '되돌린 걸 다시 <b>앞으로 되살리기(Ctrl+Shift+Z)</b> 하려면?', explain: '오른쪽으로 도는 화살표가 <b>다시 실행</b>이에요. 되돌린 걸 다시 살려요.' },
    { id: 'playShow', name: '슬라이드 쇼', q: '<b>전체 화면으로 발표 시작</b>하려면?', explain: '화면에 <b>▶</b>가 있는 ‘슬라이드 쇼’ 버튼! 키보드 <b>F5</b>를 눌러도 돼요.' },
    { id: 'link', name: '링크 (사슬)', q: '글자나 그림에 <b>인터넷 주소를 연결</b>하려면?', explain: '쇠사슬 모양이 <b>링크</b>! 누르면 다른 화면이나 누리집으로 연결돼요.', avoid: ['share'] },
    { id: 'share', name: '공유하기', q: '만든 발표를 <b>가족이나 친구에게 보내기(공유)</b> 하려면?', explain: '점 세 개가 선으로 이어진 모양이 <b>공유</b>! 링크를 만들어 보낼 수 있어요.', avoid: ['link'] }
  ];
  var QUIZ_BY_ID = {};
  QUIZ_POOL.forEach(function (x) { QUIZ_BY_ID[x.id] = x; });
  var QUIZ_MODES = { '10': { n: 10, label: '⚡ 10문제 가볍게' }, '30': { n: 30, label: '🏆 전체 30문제 마스터 도전' } };
  var PRAISE = ['정답! 짝짝짝 👏', '와, 대단해! ⭐', '보물 찾았다! 🎉', '천재 채안이! ✨', '정확해요! 멋지다! 🌟'];

  /* ── 레벨 1~5 퀘스트 ── */
  var LEVELS = [
    { n: 1, name: '나만의 첫 표지', items: [
      { k: 'bg', label: '배경 꾸미기', test: function (c, a) { return !!a.bg; } },
      { k: 'title', label: '제목 쓰기', test: function (c) { return !!c.title; } },
      { k: 'textStyle', label: '글자 색·크기 바꾸기', test: function (c, a) { return !!a.textStyle; } },
      { k: 'sticker', label: '스티커 붙이기', test: function (c) { return !!c.sticker; } }
    ] },
    { n: 2, name: '사진과 말풍선', items: [
      { k: 'photo', label: '내 사진 올리기', test: function (c) { return !!c.photo; } },
      { k: 'shape', label: '말풍선·도형 넣기', test: function (c) { return !!c.shape; } },
      { k: 'alignCenter', label: '글자 가운데 정렬', test: function (c, a) { return !!c.alignCenter || !!a.alignCenter; } }
    ] },
    { n: 3, name: '깔끔한 표 만들기', items: [
      { k: 'table', label: '표(2×2·3×3) 넣기', test: function (c) { return !!c.table; } },
      { k: 'cell', label: '표 칸에 글자 채우기', test: function (c) { return !!c.cell; } },
      { k: 'shapeColor', label: '도형 색 바꾸기', test: function (c, a) { return !!a.shapeColor; } }
    ] },
    { n: 4, name: '움직이는 발표', items: [
      { k: 'anim', label: '애니메이션 넣기', test: function (c) { return !!c.anim; } },
      { k: 'slideManage', label: '슬라이드 복제·순서 바꾸기', test: function (c, a) { return !!a.slideManage; } },
      { k: 'show', label: '슬라이드 쇼 해보기', test: function (c, a) { return !!a.show; } }
    ] },
    { n: 5, name: '진짜 PPT로 저장', items: [
      { k: 'export', label: '.pptx 파일로 저장하기', test: function (c, a) { return !!a.export; } }
    ] }
  ];
  function levelByN(n) {
    for (var i = 0; i < LEVELS.length; i++) if (String(LEVELS[i].n) === String(n)) return LEVELS[i];
    return LEVELS[0];
  }

  /* ── 구글 프레젠테이션 실전 미션 8단계 ── */
  var GOOGLE_MISSIONS = [
    { n: 1, title: '새 프레젠테이션 열고 제목·테마 고르기',
      path: ['＋ 새로 만들기', '🎨 테마'], 
      desc: '맨 위 <b>제목 칸</b>을 눌러 발표 이름을 써요. 오른쪽의 <b>테마</b>를 고르면 슬라이드가 예쁜 색으로 바뀌어요!',
      svg: '<svg viewBox="0 0 120 70" aria-hidden="true"><rect x="4" y="8" width="72" height="54" rx="5" fill="#fff" stroke="#F0B356" stroke-width="2.5"/><rect x="6.5" y="10.5" width="67" height="14" rx="3" fill="#FFD98A"/><text x="40" y="50" text-anchor="middle" font-family="Jua, sans-serif" font-size="12" fill="#8A5410">내 발표</text><circle cx="94" cy="22" r="9" fill="#FF8A66"/><circle cx="106" cy="38" r="9" fill="#57C9A0"/><circle cx="90" cy="50" r="9" fill="#7CC3F5"/><path d="M84 14 l4 -8" stroke="#B08850" stroke-width="2" stroke-linecap="round"/></svg>' },
    { n: 2, title: '글상자·글꼴·크기·정렬 바꾸기',
      path: ['삽입 › 텍스트 상자', 'B', '정렬 아이콘'],
      desc: '글을 쓰고 싶은 곳에 <b>텍스트 상자</b>를 그리고, 글자를 긁어서 <b>굵게(B)</b>·크기·<b>가운데 정렬</b>을 바꿔 봐요.',
      svg: '<svg viewBox="0 0 120 70" aria-hidden="true"><rect x="6" y="12" width="108" height="46" rx="6" fill="#FFFBF0" stroke="#E3B25B" stroke-width="2.5"/><text x="36" y="44" font-family="Arial Black, Arial" font-weight="900" font-size="20" fill="#4A3320">가나</text><rect x="68" y="20" width="20" height="18" rx="3" fill="#FFE7A6" stroke="#EBA935" stroke-width="2"/><text x="78" y="34" text-anchor="middle" font-family="Arial" font-weight="900" font-size="13" fill="#8A5410">B</text><path d="M72 56 h40 M76 47 h32" stroke="#B9A78C" stroke-width="2.6" stroke-linecap="round"/></svg>' },
    { n: 3, title: '내 사진·웹 이미지 넣기',
      path: ['삽입 › 이미지', '업로드 / 웹 검색'],
      desc: '맥북에 있는 사진은 <b>업로드</b>, 인터넷 사진은 <b>웹 검색</b>으로 찾아 넣어요. 사진 모서리를 끌어 크기도 바꿔 봐요!',
      svg: '<svg viewBox="0 0 120 70" aria-hidden="true"><rect x="8" y="10" width="82" height="52" rx="6" fill="#DDF7EC" stroke="#2E9E78" stroke-width="2.5"/><circle cx="30" cy="27" r="6" fill="#FFC53D"/><path d="M12 56 L38 33 L52 46 L64 36 L86 56 Z" fill="#57C9A0"/><circle cx="101" cy="42" r="15" fill="#5B8DEF" stroke="#fff" stroke-width="3"/><path d="M101 50 V34 M94 41 l7 -7 7 7" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>' },
    { n: 4, title: '도형·말풍선 꾸미기',
      path: ['삽입 › 도형', '채우기 색 · 테두리 색'],
      desc: '동그라미·네모·<b>말풍선</b>을 넣고, <b>채우기 색</b>과 <b>테두리 색</b>을 바꾸면 슬라이드가 더 예뻐져요.',
      svg: '<svg viewBox="0 0 120 70" aria-hidden="true"><circle cx="24" cy="26" r="13" fill="#FFC53D" stroke="#C98A00" stroke-width="2.5"/><rect x="44" y="13" width="26" height="26" rx="4" fill="#57C9A0" stroke="#1E8F73" stroke-width="2.5"/><path d="M82 39 L97 13 L112 39 Z" fill="#FF8FB0" stroke="#E0547D" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 44 H60 Q66 44 66 50 V56 Q66 62 60 62 H40 L30 68 Q32 63 32 62 H22 Q16 62 16 56 V50 Q16 44 22 44Z" fill="#7CC3F5" stroke="#2E6FD6" stroke-width="2.5" stroke-linejoin="round"/></svg>' },
    { n: 5, title: '표 만들어 시간표·비교표 넣기',
      path: ['삽입 › 표'],
      desc: '행과 열 수를 고르면 표가 짠! <b>칸을 누르면</b> 글자를 쓸 수 있어요. 시간표·비교표에 딱이에요.',
      svg: '<svg viewBox="0 0 120 70" aria-hidden="true"><rect x="14" y="10" width="92" height="52" rx="5" fill="#fff"/><rect x="14" y="10" width="92" height="17" rx="5" fill="#FFE7B8"/><rect x="14" y="10" width="92" height="52" rx="5" fill="none" stroke="#7E6448" stroke-width="2.6"/><path d="M14 27 H106 M14 44 H106 M45 10 V62 M76 10 V62" stroke="#7E6448" stroke-width="2.2"/></svg>' },
    { n: 6, title: '새 슬라이드 추가 & 복제하기',
      path: ['＋ 새 슬라이드', 'Ctrl+D · Cmd+D'],
      desc: '슬라이드를 더 만들려면 왼쪽 위 <b>＋</b>, 똑같은 슬라이드를 하나 더 만들려면 맥에서는 <b>Cmd+D</b>를 눌러요.',
      svg: '<svg viewBox="0 0 120 70" aria-hidden="true"><rect x="8" y="10" width="52" height="34" rx="5" fill="#FFE7B8" stroke="#E3B25B" stroke-width="2.5"/><rect x="34" y="24" width="56" height="38" rx="5" fill="#fff" stroke="#E3B25B" stroke-width="2.5"/><rect x="45" y="34" width="24" height="5" rx="2.5" fill="#FFD98A"/><rect x="45" y="45" width="34" height="5" rx="2.5" fill="#FFE7B8"/><circle cx="98" cy="16" r="12" fill="#57C9A0" stroke="#fff" stroke-width="3"/><path d="M98 10 v12 M92 16 h12" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>' },
    { n: 7, title: '움직이는 애니메이션 & 화면 전환',
      path: ['삽입 › 애니메이션', '슬라이드 › 전환'],
      desc: '글자나 그림을 누르고 <b>애니메이션</b>을 넣으면 나타날 때 움직여요. <b>전환</b>은 다음 장으로 넘어갈 때의 효과예요.',
      svg: '<svg viewBox="0 0 120 70" aria-hidden="true"><path d="M18 52 Q30 40 42 44" stroke="#FFC53D" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round" fill="none"/><path d="M28 36 Q40 26 52 32" stroke="#FF9EC2" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round" fill="none"/><path d="M64 12 L70 26 L85 28 L74 38 L77 53 L64 45 L51 53 L54 38 L43 28 L58 26 Z" fill="#FFD43B" stroke="#E8A100" stroke-width="2.6" stroke-linejoin="round"/><path d="M90 42 l10 -6 M90 50 l12 2" stroke="#7C6BA8" stroke-width="3" stroke-linecap="round"/><circle cx="107" cy="34" r="4" fill="#7C6BA8" opacity=".5"/></svg>' },
    { n: 8, title: '전체 화면 발표 & 공유하기',
      path: ['슬라이드 쇼 › 처음부터', '공유'],
      desc: '오른쪽 위 <b>슬라이드 쇼</b>를 누르면 전체 화면으로 발표! <b>공유</b>를 누르면 링크를 만들어 가족에게 보여 줄 수 있어요.',
      svg: '<svg viewBox="0 0 120 70" aria-hidden="true"><rect x="8" y="8" width="68" height="42" rx="5" fill="#DDF1FF" stroke="#3D8BD9" stroke-width="2.5"/><path d="M32 20 L54 29 L32 38 Z" fill="#FF7A59"/><path d="M28 58 H56 M42 50 V58" stroke="#3D8BD9" stroke-width="3" stroke-linecap="round"/><circle cx="98" cy="24" r="7" fill="#57C9A0"/><circle cx="88" cy="46" r="7" fill="#5B8DEF"/><circle cx="110" cy="46" r="7" fill="#FFC53D"/><path d="M92 30 L82 40 M104 29 L106 39 M96 46 H102" stroke="#7E6448" stroke-width="2.4" stroke-linecap="round"/></svg>' }
  ];

  /* ───────────────────────── 효과음 ───────────────────────── */
  var Snd = (function () {
    var enabled = true;
    try { enabled = localStorage.getItem(LS_SOUND) !== '0'; } catch (e) {}
    var ctx = null;
    function getCtx() {
      if (!enabled) return null;
      try {
        if (!ctx) {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          ctx = new AC();
        }
        if (ctx.state === 'suspended') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
        return ctx;
      } catch (e) { return null; }
    }
    function tone(freq, delay, dur, type, vol, endFreq) {
      var c = getCtx(); if (!c) return;
      try {
        var t0 = c.currentTime + delay;
        var o = c.createOscillator(), g = c.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, t0);
        if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); g.connect(c.destination);
        o.start(t0); o.stop(t0 + dur + 0.03);
      } catch (e) {}
    }
    function noise(delay, dur, vol, freq, q) {
      var c = getCtx(); if (!c) return;
      try {
        var t0 = c.currentTime + delay;
        var len = Math.max(1, Math.floor(c.sampleRate * dur));
        var buf = c.createBuffer(1, len, c.sampleRate);
        var d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = c.createBufferSource(); src.buffer = buf;
        var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1800; f.Q.value = q || 0.9;
        var g = c.createGain();
        g.gain.setValueAtTime(vol || 0.08, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(f); f.connect(g); g.connect(c.destination);
        src.start(t0); src.stop(t0 + dur + 0.02);
      } catch (e) {}
    }
    var api = {
      get enabled() { return enabled; },
      unlock: function () { getCtx(); },
      toggle: function () {
        enabled = !enabled;
        try { localStorage.setItem(LS_SOUND, enabled ? '1' : '0'); } catch (e) {}
        syncSoundBtn();
        if (enabled) api.pop();
        return enabled;
      },
      click: function () { tone(1400, 0, .05, 'triangle', .055, 900); noise(0, .035, .045, 2400, 1.2); },
      pop: function () { tone(480, 0, .14, 'sine', .15, 960); tone(720, .03, .1, 'sine', .06, 1200); },
      ding: function () { tone(880, 0, .16, 'triangle', .1); tone(1320, .09, .24, 'triangle', .095); },
      wrong: function () { tone(300, 0, .16, 'sine', .09, 220); tone(200, .12, .18, 'sine', .07, 160); },
      fanfare: function () {
        var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach(function (f, i) { tone(f, i * 0.11, i === notes.length - 1 ? 0.5 : 0.22, 'triangle', .115); });
        tone(261.6, 0, .55, 'sine', .055); tone(392, .44, .6, 'sine', .055);
      },
      applause: function () {
        for (var i = 0; i < 26; i++) noise(Math.random() * 1.2, .05 + Math.random() * .05, .03 + Math.random() * .03, 1200 + Math.random() * 1600, .7);
      }
    };
    return api;
  })();

  function syncSoundBtn() {
    var b = $('#sound-btn'); var on = Snd.enabled;
    if (!b) return;
    b.classList.toggle('off', !on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? '효과음 끄기' : '효과음 켜기');
  }

  /* ───────────────────────── 색종이 ───────────────────────── */
  var Confetti = (function () {
    var canvas = $('#confetti');
    var ctx = canvas.getContext('2d');
    var COLORS = ['#FF7A59', '#FFC53D', '#57C9A0', '#6BB8F0', '#FF9EC2', '#B388F5', '#FF6B81', '#FFE066'];
    var parts = [], raf = 0, dpr = 1, rainUntil = 0, last = 0;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    resize();
    function add(x, y, vx, vy, size, ttl, shape, color) {
      parts.push({
        x: x, y: y, vx: vx, vy: vy, size: size, ttl: ttl, age: 0,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - .5) * .28,
        shape: shape, color: color || COLORS[Math.floor(Math.random() * COLORS.length)],
        sway: Math.random() * Math.PI * 2
      });
    }
    function burst(x, y, n, angle, spread, power) {
      n = n || 36; angle = angle === undefined ? 0 : angle; spread = spread || Math.PI * 2; power = power || 9;
      for (var i = 0; i < n; i++) {
        var a = angle + (Math.random() - .5) * spread;
        var sp = power * (.35 + Math.random() * .85);
        add(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 5 + Math.random() * 6, 60 + Math.random() * 36, Math.random() < .62 ? 'rect' : 'circle');
      }
      kick();
    }
    function rain(ms) { rainUntil = performance.now() + (ms || 2200); kick(); }
    function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
    function tick(now) {
      var dt = Math.min(2.5, (now - last) / 16.67); last = now;
      if (now < rainUntil) {
        for (var i = 0; i < 5; i++) {
          add(Math.random() * window.innerWidth, -14, (Math.random() - .5) * 2.2, 2.2 + Math.random() * 3.2, 5 + Math.random() * 7, 150 + Math.random() * 80, Math.random() < .6 ? 'rect' : 'circle');
        }
      }
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (var j = parts.length - 1; j >= 0; j--) {
        var p = parts[j];
        p.age += dt;
        if (p.age > p.ttl || p.y > window.innerHeight + 40) { parts.splice(j, 1); continue; }
        p.vy += 0.16 * dt; p.vx *= Math.pow(0.992, dt); p.vy *= Math.pow(0.992, dt);
        p.x += p.vx * dt + Math.sin(p.age * 0.12 + p.sway) * 0.5 * dt;
        p.y += p.vy * dt; p.rot += p.vr * dt;
        var alpha = Math.min(1, (p.ttl - p.age) / 18);
        ctx.save(); ctx.globalAlpha = Math.max(0, alpha); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
        if (p.shape === 'rect') { ctx.fillRect(-p.size / 2, -p.size * .29, p.size, p.size * .58); }
        else { ctx.beginPath(); ctx.arc(0, 0, p.size * .45, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      if (parts.length || now < rainUntil) { raf = requestAnimationFrame(tick); }
      else { raf = 0; ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); }
    }
    function burstFromEl(el, n) {
      if (!el || !el.getBoundingClientRect) return;
      var r = el.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, n || 24, -Math.PI / 2, Math.PI * 1.3, 8);
    }
    return { burst: burst, rain: rain, burstFromEl: burstFromEl };
  })();

  var toastTimer = 0;
  function toast(msg, ms) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 1600);
  }

  /* ───────────────────────── 상태 ───────────────────────── */
  function freshState() {
    return {
      v: 2,
      slides: [
        { id: newId(), bg: 'white', elements: [] },
        { id: newId(), bg: 'white', elements: [] },
        { id: newId(), bg: 'white', elements: [] }
      ],
      current: 0,
      level: '1',
      acts: { bg: false, textStyle: false, alignCenter: false, shapeColor: false, slideManage: false, show: false, export: false },
      levels: {}
    };
  }
  function sanitizeTextAlign(v) { return (v === 'center' || v === 'right') ? v : 'left'; }
  function sanitizeFont(v) { return FONTS[v] ? v : 'jua'; }
  function sanitizeAnim(v) { return (v === 'fade' || v === 'fly' || v === 'bounce') ? v : 'none'; }

  function sanitizeElem(e) {
    if (!e || typeof e !== 'object') return null;
    var id = (typeof e.id === 'string' && e.id) ? e.id : newId();
    if (e.type === 'text') {
      return {
        id: id, type: 'text',
        text: String(e.text === undefined ? '' : e.text).slice(0, 40),
        x: clamp(Number(e.x) || 0, 0, W), y: clamp(Number(e.y) || 0, 0, H),
        w: clamp(Number(e.w) || 420, 120, 900),
        size: clamp(Number(e.size) || 44, 24, 120), bold: !!e.bold, italic: !!e.italic, underline: !!e.underline,
        align: sanitizeTextAlign(e.align), font: sanitizeFont(e.font),
        color: TEXT_COLORS.indexOf(e.color) >= 0 ? e.color : TEXT_COLORS[0],
        anim: sanitizeAnim(e.anim)
      };
    }
    if (e.type === 'sticker' && STICKERS[e.kind]) {
      return {
        id: id, type: 'sticker', kind: e.kind,
        x: clamp(Number(e.x) || 0, 0, W), y: clamp(Number(e.y) || 0, 0, H),
        size: clamp(Number(e.size) || 120, 48, 320), anim: sanitizeAnim(e.anim)
      };
    }
    if (e.type === 'shape') {
      var sk = shapeById(e.kind);
      return {
        id: id, type: 'shape', kind: sk.id,
        x: clamp(Number(e.x) || 0, 0, W), y: clamp(Number(e.y) || 0, 0, H),
        w: clamp(Number(e.w) || sk.w, 48, 900), h: clamp(Number(e.h) || sk.h, 48, 520),
        fill: SHAPE_FILLS.indexOf(e.fill) >= 0 ? e.fill : SHAPE_FILLS[0],
        stroke: SHAPE_STROKES.indexOf(e.stroke) >= 0 ? e.stroke : SHAPE_STROKES[0],
        anim: sanitizeAnim(e.anim)
      };
    }
    if (e.type === 'image') {
      if (typeof e.src !== 'string' || e.src.indexOf('data:image/') !== 0) return null;
      return {
        id: id, type: 'image', src: e.src,
        x: clamp(Number(e.x) || 0, 0, W), y: clamp(Number(e.y) || 0, 0, H),
        w: clamp(Number(e.w) || 320, 48, 900), h: clamp(Number(e.h) || 240, 48, 520),
        anim: sanitizeAnim(e.anim)
      };
    }
    if (e.type === 'table') {
      var rows = clamp(Math.round(Number(e.rows) || 2), 2, 4);
      var cols = clamp(Math.round(Number(e.cols) || 2), 2, 4);
      var cells = [];
      for (var r = 0; r < rows; r++) {
        var row = [];
        for (var c = 0; c < cols; c++) {
          var v = (Array.isArray(e.cells) && Array.isArray(e.cells[r])) ? e.cells[r][c] : '';
          row.push(String(v === undefined ? '' : v).slice(0, 40));
        }
        cells.push(row);
      }
      return {
        id: id, type: 'table',
        x: clamp(Number(e.x) || 0, 0, W), y: clamp(Number(e.y) || 0, 0, H),
        w: clamp(Number(e.w) || 480, 240, 900), h: clamp(Number(e.h) || (rows * 64 + 20), 120, 520),
        rows: rows, cols: cols, cells: cells, anim: sanitizeAnim(e.anim)
      };
    }
    return null;
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(LS_STATE);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.slides) && s.slides.length) {
          var slides = s.slides.slice(0, MAX_SLIDES).map(function (sl) {
            return {
              id: (sl && typeof sl.id === 'string') ? sl.id : newId(),
              bg: bgById(sl && sl.bg).id,
              elements: (sl && Array.isArray(sl.elements)) ? sl.elements.map(sanitizeElem).filter(Boolean) : []
            };
          });
          var def = freshState();
          var acts = def.acts;
          if (s.acts && typeof s.acts === 'object') {
            Object.keys(acts).forEach(function (k) { acts[k] = !!s.acts[k]; });
          }
          var levels = {};
          if (s.levels && typeof s.levels === 'object') {
            LEVELS.forEach(function (L) {
              var r = s.levels[L.n] || s.levels[String(L.n)];
              if (r && typeof r === 'object') {
                var done = {};
                L.items.forEach(function (it) { if (r.done && r.done[it.k]) done[it.k] = true; });
                levels[L.n] = { done: done, cleared: !!r.cleared };
              }
            });
          }
          var lv = (['1', '2', '3', '4', '5', 'free'].indexOf(String(s.level)) >= 0) ? String(s.level) : '1';
          return {
            v: 2, slides: slides,
            current: clamp(Number(s.current) || 0, 0, slides.length - 1),
            level: lv, acts: acts, levels: levels
          };
        }
      }
    } catch (e) {}
    return freshState();
  }

  var state = loadState();
  var saveWarned = false;
  function save() {
    try { localStorage.setItem(LS_STATE, JSON.stringify(state)); }
    catch (e) {
      if (!saveWarned) { saveWarned = true; toast('저장 공간이 부족해요. 사진을 줄이거나 슬라이드를 정리해 주세요!', 2600); }
    }
  }

  var selectedId = null;
  var activeTab = 'studio';
  var showState = { active: false, index: 0, celebrated: false };
  var undoStack = [], redoStack = [];

  function curSlide() { return state.slides[state.current]; }
  function selectedElm() {
    if (!selectedId) return null;
    var els = curSlide().elements;
    for (var i = 0; i < els.length; i++) if (els[i].id === selectedId) return els[i];
    return null;
  }
  function allElems() {
    var out = [];
    state.slides.forEach(function (s) { s.elements.forEach(function (e) { out.push(e); }); });
    return out;
  }

  /* ───────────────────────── 되돌리기(히스토리) ───────────────────────── */
  function snapshot() { return JSON.stringify({ slides: state.slides, current: state.current }); }
  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack.length = 0;
    updateUndoBtns();
  }
  function updateUndoBtns() {
    var u = $('#undo-btn'), r = $('#redo-btn');
    if (u) u.disabled = undoStack.length === 0;
    if (r) r.disabled = redoStack.length === 0;
  }
  function undo() {
    if (!undoStack.length) { toast('되돌릴 것이 없어요!', 1200); return; }
    redoStack.push(snapshot());
    var prev = JSON.parse(undoStack.pop());
    state.slides = prev.slides.map(function (sl) {
      return { id: sl.id, bg: bgById(sl.bg).id, elements: (sl.elements || []).map(sanitizeElem).filter(Boolean) };
    });
    state.current = clamp(prev.current || 0, 0, state.slides.length - 1);
    selectedId = null;
    save(); renderSlide(); renderThumbs(); renderInspector(); updateSwatches(); updateUndoBtns();
    Snd.click(); toast('되돌렸어요! ↩', 1200);
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    var next = JSON.parse(redoStack.pop());
    state.slides = next.slides.map(function (sl) {
      return { id: sl.id, bg: bgById(sl.bg).id, elements: (sl.elements || []).map(sanitizeElem).filter(Boolean) };
    });
    state.current = clamp(next.current || 0, 0, state.slides.length - 1);
    selectedId = null;
    save(); renderSlide(); renderThumbs(); renderInspector(); updateSwatches(); updateUndoBtns();
    Snd.click(); toast('다시 실행했어요! ↪', 1200);
  }

  /* ───────────────────────── 요소 DOM ───────────────────────── */
  function buildElem(elm, opt) {
    opt = opt || {};
    var interactive = !!opt.interactive;
    var mode = opt.mode || (interactive ? 'edit' : 'thumb');
    var d = document.createElement('div');
    d.className = 'elem ' + elm.type;
    d.dataset.id = elm.id;
    if (elm.type === 'text') d.classList.add('font-' + elm.font);
    d.style.left = elm.x + 'px';
    d.style.top = elm.y + 'px';

    if (elm.type === 'text') {
      d.style.width = elm.w + 'px';
      d.style.fontSize = elm.size + 'px';
      d.style.color = elm.color;
      d.style.textAlign = elm.align || 'left';
      d.classList.toggle('is-bold', !!elm.bold);
      d.classList.toggle('is-italic', !!elm.italic);
      d.classList.toggle('is-underline', !!elm.underline);
      d.textContent = elm.text;
      if (interactive) attachTextHandlers(d, elm);
    } else if (elm.type === 'sticker') {
      d.style.width = elm.size + 'px';
      d.style.height = elm.size + 'px';
      d.innerHTML = STICKERS[elm.kind].svg;
    } else if (elm.type === 'shape') {
      d.style.width = elm.w + 'px';
      d.style.height = elm.h + 'px';
      d.innerHTML = shapeSvg(elm.kind, elm.fill, elm.stroke);
    } else if (elm.type === 'image') {
      d.style.width = elm.w + 'px';
      d.style.height = elm.h + 'px';
      var img = document.createElement('img');
      img.src = elm.src; img.alt = ''; img.draggable = false;
      d.appendChild(img);
    } else if (elm.type === 'table') {
      d.style.width = elm.w + 'px';
      d.style.height = elm.h + 'px';
      if (interactive) {
        var grip = document.createElement('div');
        grip.className = 'tbl-grip';
        grip.textContent = '⠿ 표 옮기기';
        d.appendChild(grip);
      }
      var tbl = document.createElement('div');
      tbl.className = 'tbl' + (interactive ? '' : ' no-grip');
      tbl.style.gridTemplateColumns = 'repeat(' + elm.cols + ', minmax(0, 1fr))';
      tbl.style.gridTemplateRows = 'repeat(' + elm.rows + ', minmax(0, 1fr))';
      for (var r = 0; r < elm.rows; r++) {
        for (var c = 0; c < elm.cols; c++) {
          var cell = document.createElement('div');
          cell.className = 'tcell' + (c === elm.cols - 1 ? ' last-col' : '') + (r === elm.rows - 1 ? ' last-row' : '');
          cell.dataset.r = String(r); cell.dataset.c = String(c);
          cell.textContent = elm.cells[r][c] || '';
          if (interactive) attachCellHandlers(cell, elm, r, c);
          tbl.appendChild(cell);
        }
      }
      d.appendChild(tbl);
    }

    if (interactive) {
      if (elm.id === selectedId) d.classList.add('selected');
      attachDrag(d, elm);
      var handle = document.createElement('div');
      handle.className = 'resize-handle';
      handle.title = '끌어서 크기 바꾸기';
      d.appendChild(handle);
      attachResize(handle, d, elm);
    } else if (mode === 'present') {
      var anim = elm.anim || 'none';
      if (anim !== 'none') {
        d.classList.add('p-anim-' + anim);
        d.dataset.anim = anim;
        d.dataset.animState = 'playing';
      }
    }
    return d;
  }

  function canvasScale() {
    var vp = $('#canvas-viewport');
    var w = vp ? vp.clientWidth : 0;
    return (w > 0 ? w : W) / W;
  }

  function syncElemNode(d, elm) {
    if (!d) return;
    if (elm.type === 'text') {
      d.style.width = elm.w + 'px';
      d.style.fontSize = elm.size + 'px';
    } else if (elm.type === 'sticker') {
      d.style.width = elm.size + 'px';
      d.style.height = elm.size + 'px';
    } else {
      d.style.width = elm.w + 'px';
      d.style.height = elm.h + 'px';
    }
    d.style.left = elm.x + 'px';
    d.style.top = elm.y + 'px';
  }
  function nodeFor(elm) { return $('#slide-inner .elem[data-id="' + elm.id + '"]'); }

  function attachDrag(d, elm) {
    d.addEventListener('pointerdown', function (e) {
      if (d.classList.contains('editing')) return;
      if (e.target && e.target.closest && e.target.closest('.tcell, .resize-handle')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      selectElem(elm.id);
      var k = canvasScale();
      var sx = e.clientX, sy = e.clientY, ox = elm.x, oy = elm.y;
      var moved = false;
      try { d.setPointerCapture(e.pointerId); } catch (err) {}
      function onMove(ev) {
        var dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
        if (!moved && Math.abs(dx) + Math.abs(dy) > 1.5) { moved = true; pushUndo(); }
        if (!moved) return;
        var w = d.offsetWidth || 10, h = d.offsetHeight || 10;
        elm.x = clamp(Math.round(ox + dx), 0, Math.max(0, W - w));
        elm.y = clamp(Math.round(oy + dy), 0, Math.max(0, H - h));
        d.style.left = elm.x + 'px';
        d.style.top = elm.y + 'px';
      }
      function onUp() {
        d.removeEventListener('pointermove', onMove);
        d.removeEventListener('pointerup', onUp);
        d.removeEventListener('pointercancel', onUp);
        try { d.releasePointerCapture(e.pointerId); } catch (err) {}
        if (moved) { save(); renderThumbs(); Snd.click(); }
        renderInspector();
      }
      d.addEventListener('pointermove', onMove);
      d.addEventListener('pointerup', onUp);
      d.addEventListener('pointercancel', onUp);
    });
  }

  function attachResize(handle, d, elm) {
    handle.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      var k = canvasScale();
      var sx = e.clientX, sy = e.clientY;
      var ow = d.offsetWidth || 60, oh = d.offsetHeight || 60;
      var aspect = oh / Math.max(1, ow);
      var moved = false;
      try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      function onMove(ev) {
        var dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
        if (!moved && Math.abs(dx) + Math.abs(dy) > 1.5) { moved = true; pushUndo(); }
        if (!moved) return;
        if (elm.type === 'text') {
          elm.w = clamp(Math.round(ow + dx), 120, 900);
        } else if (elm.type === 'sticker') {
          elm.size = clamp(Math.round(ow + Math.max(dx, dy)), 48, 320);
        } else if (elm.type === 'image') {
          var w = clamp(Math.round(ow + dx), 48, 900);
          var h = Math.round(w * aspect);
          if (h > 520) { h = 520; w = Math.round(h / aspect); }
          if (h < 48) { h = 48; w = Math.round(h / aspect); }
          elm.w = clamp(w, 48, 900); elm.h = clamp(h, 48, 520);
        } else if (elm.type === 'table') {
          elm.w = clamp(Math.round(ow + dx), 240, 900);
          elm.h = clamp(Math.round(oh + dy), 120, 520);
        } else {
          elm.w = clamp(Math.round(ow + dx), 48, 900);
          elm.h = clamp(Math.round(oh + dy), 48, 520);
        }
        if (elm.type === 'text') { elm.x = clamp(elm.x, 0, Math.max(0, W - elm.w)); }
        else if (elm.type === 'sticker') { elm.x = clamp(elm.x, 0, Math.max(0, W - elm.size)); elm.y = clamp(elm.y, 0, Math.max(0, H - elm.size)); }
        else { elm.x = clamp(elm.x, 0, Math.max(0, W - elm.w)); elm.y = clamp(elm.y, 0, Math.max(0, H - elm.h)); }
        syncElemNode(d, elm);
      }
      function onUp() {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        try { handle.releasePointerCapture(e.pointerId); } catch (err) {}
        if (moved) { save(); renderThumbs(); Snd.click(); evaluateLevels(); }
        renderInspector();
      }
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });
  }

  function attachTextHandlers(d, elm) {
    d.addEventListener('dblclick', function (e) {
      e.stopPropagation();
      if (d.classList.contains('editing')) return;
      selectElem(elm.id);
      startEdit(d, elm);
    });
  }

  function startEdit(d, elm) {
    pushUndo();
    d.classList.add('editing');
    d.contentEditable = 'true';
    d.spellcheck = false;
    d.focus();
    try {
      var range = document.createRange(); range.selectNodeContents(d); range.collapse(false);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    } catch (e) {}
    function onInput() {
      var raw = d.textContent || '';
      if (raw.length > 40) { raw = raw.slice(0, 40); d.textContent = raw; }
      elm.text = raw;
      var inp = $('#text-input');
      if (inp && document.activeElement !== inp) inp.value = raw;
      save(); renderThumbs(); evaluateLevels();
    }
    function onKey(ev) {
      ev.stopPropagation();
      if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); d.blur(); }
    }
    function onBlur() {
      d.removeEventListener('input', onInput);
      d.removeEventListener('keydown', onKey);
      d.removeEventListener('blur', onBlur);
      d.classList.remove('editing');
      d.contentEditable = 'false';
      var t = (d.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      elm.text = t; d.textContent = t;
      save(); renderThumbs(); renderInspector(); evaluateLevels();
    }
    d.addEventListener('input', onInput);
    d.addEventListener('keydown', onKey);
    d.addEventListener('blur', onBlur);
  }

  function attachCellHandlers(cell, elm, r, c) {
    cell.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      selectElem(elm.id);
    });
    cell.addEventListener('click', function (ev) {
      ev.stopPropagation();
      selectElem(elm.id);
      startCellEdit(cell, elm, r, c);
    });
  }

  function startCellEdit(cell, elm, r, c) {
    if (cell.classList.contains('editing')) return;
    cell.classList.add('editing');
    cell.contentEditable = 'true';
    cell.spellcheck = false;
    cell.focus();
    try {
      var range = document.createRange(); range.selectNodeContents(cell); range.collapse(false);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    } catch (e) {}
    var pushed = false;
    function onInput() {
      if (!pushed) { pushed = true; pushUndo(); }
      var t = (cell.textContent || '').slice(0, 40);
      elm.cells[r][c] = t;
      save(); renderThumbs(); evaluateLevels();
    }
    function onKey(ev) {
      ev.stopPropagation();
      if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); cell.blur(); }
    }
    function onBlur() {
      cell.removeEventListener('input', onInput);
      cell.removeEventListener('keydown', onKey);
      cell.removeEventListener('blur', onBlur);
      cell.classList.remove('editing');
      cell.contentEditable = 'false';
      var t = (cell.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      cell.textContent = t;
      elm.cells[r][c] = t;
      save(); renderThumbs(); renderInspector(); evaluateLevels();
    }
    cell.addEventListener('input', onInput);
    cell.addEventListener('keydown', onKey);
    cell.addEventListener('blur', onBlur);
  }

  /* ───────────────────────── 렌더 ───────────────────────── */
  function renderSlide() {
    var slide = curSlide();
    var inner = $('#slide-inner');
    inner.style.background = bgById(slide.bg).css;
    inner.innerHTML = '';
    if (!slide.elements.length) {
      var hint = document.createElement('div');
      hint.className = 'empty-hint';
      hint.textContent = '✨ 흰 도화지에 글자·도형·사진을 꾸며 보세요! ✨';
      inner.appendChild(hint);
    }
    slide.elements.forEach(function (e) { inner.appendChild(buildElem(e, { interactive: true, mode: 'edit' })); });
    updateIndicator();
    updateScales();
  }

  function updateScales() {
    var vp = $('#canvas-viewport'); if (!vp) return;
    var sw = $('#stage-wrap'); if (!sw) return;
    var availW = sw.clientWidth, availH = sw.clientHeight;
    var vw;
    if (window.innerWidth > 1100 && availH > 80) vw = Math.min(availW, Math.floor(availH * 16 / 9));
    else vw = availW || W;
    vw = Math.max(200, vw);
    vp.style.width = vw + 'px';
    vp.style.height = Math.round(vw * 9 / 16) + 'px';
    var inner = $('#slide-inner');
    if (inner) inner.style.transform = 'scale(' + (vw / W) + ')';
    $$('.thumb-frame').forEach(function (fr) {
      var tw = fr.clientWidth; var ti = fr.querySelector('.thumb-inner');
      if (tw > 0 && ti) ti.style.transform = 'scale(' + (tw / W) + ')';
    });
    if (showState.active) fitPresent();
  }

  function renderThumbs() {
    var wrap = $('#thumbs'); if (!wrap) return;
    wrap.innerHTML = '';
    state.slides.forEach(function (sl, i) {
      var item = document.createElement('div');
      item.className = 'thumb-item';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'thumb' + (i === state.current ? ' active' : '');
      b.dataset.i = String(i);
      b.setAttribute('aria-label', (i + 1) + '장 슬라이드' + (i === state.current ? ' (지금 보고 있음)' : ''));
      b.setAttribute('aria-pressed', i === state.current ? 'true' : 'false');
      var fr = document.createElement('div'); fr.className = 'thumb-frame';
      var ti = document.createElement('div'); ti.className = 'thumb-inner';
      ti.style.background = bgById(sl.bg).css;
      sl.elements.forEach(function (e) { ti.appendChild(buildElem(e, { interactive: false, mode: 'thumb' })); });
      fr.appendChild(ti); b.appendChild(fr);
      var num = document.createElement('span'); num.className = 'thumb-num'; num.textContent = (i + 1) + '장';
      b.appendChild(num);
      b.addEventListener('click', function () { gotoSlide(i); });
      item.appendChild(b);

      var ctrls = document.createElement('div'); ctrls.className = 'thumb-ctrls';
      var defs = [
        { act: 'dup', icon: '📄', title: '슬라이드 복제' },
        { act: 'up', icon: '↑', title: '위로 옮기기' },
        { act: 'down', icon: '↓', title: '아래로 옮기기' },
        { act: 'del', icon: '🗑', title: '슬라이드 지우기' }
      ];
      defs.forEach(function (df) {
        var cb = document.createElement('button');
        cb.type = 'button';
        cb.dataset.act = df.act; cb.dataset.i = String(i);
        cb.textContent = df.icon; cb.title = df.title;
        cb.setAttribute('aria-label', (i + 1) + '장 ' + df.title);
        if (df.act === 'up' && i === 0) cb.disabled = true;
        if (df.act === 'down' && i === state.slides.length - 1) cb.disabled = true;
        if (df.act === 'del' && state.slides.length <= 1) cb.disabled = true;
        cb.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (df.act === 'dup') duplicateSlide(i);
          else if (df.act === 'up') moveSlide(i, -1);
          else if (df.act === 'down') moveSlide(i, 1);
          else if (df.act === 'del') deleteSlide(i);
        });
        ctrls.appendChild(cb);
      });
      item.appendChild(ctrls);
      wrap.appendChild(item);
    });
    updateScales();
  }

  function updateIndicator() {
    var el = $('#slide-indicator');
    if (el) el.textContent = (state.current + 1) + '장 / ' + state.slides.length + '장';
  }

  function updateSwatches() {
    var id = curSlide().bg;
    $$('#swatches .swatch').forEach(function (b) { b.classList.toggle('active', b.dataset.bg === id); });
  }

  function updateToolStates(elm) {
    var t = (elm && elm.type === 'text') ? elm : null;
    var map = [
      ['#bold-btn', !!(t && t.bold)], ['#italic-btn', !!(t && t.italic)], ['#underline-btn', !!(t && t.underline)],
      ['#align-left-btn', !!(t && t.align === 'left')], ['#align-center-btn', !!(t && t.align === 'center')], ['#align-right-btn', !!(t && t.align === 'right')],
      ['#fmt-bold', !!(t && t.bold)], ['#fmt-italic', !!(t && t.italic)], ['#fmt-underline', !!(t && t.underline)],
      ['#align-left', !!(t && t.align === 'left')], ['#align-center', !!(t && t.align === 'center')], ['#align-right', !!(t && t.align === 'right')]
    ];
    map.forEach(function (p) { var n = $(p[0]); if (n) n.classList.toggle('active', p[1]); });
    var sel = $('#font-select'); if (sel) sel.value = t ? t.font : 'jua';
    $$('#text-colors .color-dot, #insp-colors .color-dot').forEach(function (d) {
      d.classList.toggle('active', !!(t && d.dataset.color === t.color));
    });
    var sh = (elm && elm.type === 'shape') ? elm : null;
    $$('#shape-fills .color-dot').forEach(function (d) { d.classList.toggle('active', !!(sh && d.dataset.fill === sh.fill)); });
    $$('#shape-strokes .color-dot').forEach(function (d) { d.classList.toggle('active', !!(sh && d.dataset.stroke === sh.stroke)); });
  }

  var INSP_PANELS = { text: 'insp-text', shape: 'insp-shape', sticker: 'insp-sticker', image: 'insp-image', table: 'insp-table' };
  function renderInspector() {
    var elm = selectedElm();
    Object.keys(INSP_PANELS).forEach(function (k) { $('#' + INSP_PANELS[k]).classList.add('hidden'); });
    var empty = $('#insp-empty'), animBox = $('#insp-anim'), delInsp = $('#delete-btn-insp');
    var delFoot = $('#delete-btn'); if (delFoot) delFoot.disabled = !elm;
    if (!elm) {
      empty.classList.remove('hidden');
      animBox.classList.add('hidden');
      delInsp.classList.add('hidden');
      updateToolStates(null);
      return;
    }
    empty.classList.add('hidden');
    $('#' + INSP_PANELS[elm.type]).classList.remove('hidden');
    animBox.classList.remove('hidden');
    delInsp.classList.remove('hidden');
    $('#anim-select').value = elm.anim || 'none';

    if (elm.type === 'text') {
      var inp = $('#text-input');
      if (inp && document.activeElement !== inp) inp.value = elm.text;
      var fs = $('#text-font'); if (fs) fs.value = elm.font;
      $('#text-size-val').textContent = String(elm.size);
    } else if (elm.type === 'shape') {
      var sk = shapeById(elm.kind);
      $('#shape-preview').innerHTML = shapeSvg(elm.kind, elm.fill, elm.stroke);
      $('#shape-name').textContent = sk.name;
      $('#shape-size-val').textContent = Math.round(elm.w / sk.w * 100) + '%';
    } else if (elm.type === 'sticker') {
      $('#sticker-preview').innerHTML = STICKERS[elm.kind].svg;
      $('#sticker-name').textContent = STICKERS[elm.kind].name;
      $('#sticker-size-val').textContent = String(elm.size);
    } else if (elm.type === 'image') {
      var ip = $('#image-preview'); if (ip) ip.src = elm.src;
      $('#image-size-val').textContent = Math.round(elm.w) + 'px';
    } else if (elm.type === 'table') {
      $('#table-info').textContent = elm.cols + ' × ' + elm.rows + ' 표';
      $('#table-size-val').textContent = Math.round(elm.w / 480 * 100) + '%';
    }
    updateToolStates(elm);
  }

  /* ───────────────────────── 레벨 퀘스트 ───────────────────────── */
  function computeConds() {
    var els = allElems();
    var c = { title: false, sticker: false, photo: false, shape: false, table: false, cell: false, anim: false, alignCenter: false };
    els.forEach(function (e) {
      if (e.type === 'text') {
        var t = (e.text || '').trim();
        if (t.length > 0 && t !== TEXT_PLACEHOLDER) c.title = true;
        if (e.align === 'center') c.alignCenter = true;
      } else if (e.type === 'sticker') c.sticker = true;
      else if (e.type === 'image') c.photo = true;
      else if (e.type === 'shape') c.shape = true;
      else if (e.type === 'table') {
        c.table = true;
        e.cells.forEach(function (row) { row.forEach(function (t) { if ((t || '').trim().length > 0) c.cell = true; }); });
      }
      if (e.anim && e.anim !== 'none') c.anim = true;
    });
    return c;
  }

  function renderLevelBar(popKeys, popLevels) {
    var pills = $('#lv-pills'); if (!pills) return;
    pills.innerHTML = '';
    LEVELS.forEach(function (L) {
      var cleared = !!(state.levels[L.n] && state.levels[L.n].cleared);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lv-btn' + (String(state.level) === String(L.n) ? ' active' : '') + (cleared ? ' cleared' : '');
      b.dataset.level = String(L.n);
      b.innerHTML = 'Lv.' + L.n + (cleared ? ' <span class="lv-tr">🏆</span>' : '');
      b.title = 'Lv.' + L.n + ' ' + L.name + (cleared ? ' (깼어요!)' : '');
      b.setAttribute('aria-pressed', String(state.level) === String(L.n) ? 'true' : 'false');
      if (popLevels && popLevels.some(function (x) { return String(x.n) === String(L.n); })) b.classList.add('pop');
      b.addEventListener('click', function () { setLevel(String(L.n)); });
      pills.appendChild(b);
    });
    var free = document.createElement('button');
    free.type = 'button';
    free.className = 'lv-btn' + (state.level === 'free' ? ' active' : '');
    free.dataset.level = 'free';
    free.textContent = '✨ 자유';
    free.title = '자유 만들기 — 배운 기능을 마음껏!';
    free.setAttribute('aria-pressed', state.level === 'free' ? 'true' : 'false');
    free.addEventListener('click', function () { setLevel('free'); });
    pills.appendChild(free);

    var box = $('#lv-checks'); if (!box) return;
    box.innerHTML = '';
    var count = $('#lv-count');
    if (state.level === 'free') {
      var h = document.createElement('span');
      h.className = 'lv-free-hint';
      h.textContent = '✨ 자유 만들기: 배운 기능을 마음껏 써서 나만의 발표를 만들어 봐요!';
      box.appendChild(h);
      if (count) count.classList.add('hidden');
      return;
    }
    if (count) count.classList.remove('hidden');
    var L = levelByN(state.level);
    var rec = state.levels[L.n] || { done: {} };
    var name = document.createElement('span');
    name.className = 'lv-name';
    name.textContent = 'Lv.' + L.n + ' ' + L.name;
    box.appendChild(name);
    var doneCount = 0;
    L.items.forEach(function (it, idx) {
      var on = !!(rec.done && rec.done[it.k]);
      if (on) doneCount++;
      var chip = document.createElement('span');
      chip.className = 'lv-check' + (on ? ' done' : '');
      chip.dataset.k = it.k;
      chip.innerHTML = '<span class="c-ic">' + (on ? '✓' : String(idx + 1)) + '</span><span class="c-tx">' + it.label + '</span>';
      if (popKeys && popKeys.indexOf(it.k) >= 0) chip.classList.add('pop');
      box.appendChild(chip);
    });
    if (count) {
      count.textContent = doneCount + ' / ' + L.items.length;
      count.classList.toggle('all', doneCount === L.items.length);
    }
    if (popKeys && popKeys.length) {
      setTimeout(function () { $$('#lv-checks .lv-check.pop, #lv-pills .lv-btn.pop').forEach(function (c) { c.classList.remove('pop'); }); }, 650);
    }
  }

  function evaluateLevels(opts) {
    opts = opts || {};
    var c = computeConds();
    var changedNow = [];
    var newlyCleared = [];
    var dirty = false;
    LEVELS.forEach(function (L) {
      var rec = state.levels[L.n];
      if (!rec) { rec = { done: {}, cleared: false }; state.levels[L.n] = rec; }
      if (!rec.done) rec.done = {};
      var all = true;
      L.items.forEach(function (it) {
        var d = !!it.test(c, state.acts);
        if (d && !rec.done[it.k]) {
          rec.done[it.k] = true; dirty = true;
          if (String(state.level) === String(L.n) && !opts.silent) changedNow.push({ n: L.n, k: it.k, label: it.label });
        }
        if (!rec.done[it.k]) all = false;
      });
      if (all && !rec.cleared) { rec.cleared = true; dirty = true; newlyCleared.push(L); }
    });
    if (dirty) save();
    renderLevelBar(changedNow, opts.silent ? [] : newlyCleared);
    if (!opts.silent) {
      if (changedNow.length) {
        Snd.ding();
        var chip = $('.lv-check[data-k="' + changedNow[0].k + '"]');
        if (chip) Confetti.burstFromEl(chip, 16);
        toast('미션 성공! ' + changedNow[0].label + ' ⭐', 1700);
      }
      newlyCleared.forEach(function (L) {
        Snd.fanfare(); Confetti.rain(2800);
        setTimeout(function () { Snd.applause(); }, 350);
        toast('🏆 Lv.' + L.n + ' 깼다! ' + L.name, 3000);
      });
    }
  }

  function setLevel(lv) {
    if (String(state.level) === String(lv)) return;
    state.level = String(lv);
    save(); Snd.click();
    renderLevelBar([], []);
    if (lv !== 'free') {
      var L = levelByN(lv);
      toast('Lv.' + L.n + ' ' + L.name + ' — 체크리스트를 하나씩 해 봐요!', 2000);
    } else {
      toast('✨ 자유 만들기 시작!', 1500);
    }
  }

  /* ───────────────────────── 동작 ───────────────────────── */
  function selectElem(id) {
    selectedId = id;
    $$('#slide-inner .elem').forEach(function (n) { n.classList.toggle('selected', n.dataset.id === id); });
    renderInspector();
  }
  function deselect() { if (selectedId) selectElem(null); }

  function gotoSlide(i) {
    if (i < 0 || i >= state.slides.length) return;
    state.current = i; selectedId = null;
    renderSlide(); renderThumbs(); renderInspector(); updateSwatches(); save();
    Snd.click();
  }

  function addSlide() {
    if (state.slides.length >= MAX_SLIDES) { toast('슬라이드는 ' + MAX_SLIDES + '장까지 만들 수 있어요! 😊', 1800); return; }
    pushUndo();
    state.slides.push({ id: newId(), bg: 'white', elements: [] });
    state.current = state.slides.length - 1; selectedId = null;
    save(); renderSlide(); renderThumbs(); renderInspector(); updateSwatches();
    Snd.pop();
    var wrap = $('#thumbs'); if (wrap) wrap.scrollTop = wrap.scrollHeight;
    evaluateLevels();
  }

  function duplicateSlide(i) {
    if (state.slides.length >= MAX_SLIDES) { toast('슬라이드는 ' + MAX_SLIDES + '장까지 만들 수 있어요! 😊', 1800); return; }
    pushUndo();
    var src = state.slides[i];
    var copy = clone(src);
    copy.id = newId();
    copy.elements.forEach(function (e) { e.id = newId(); });
    state.slides.splice(i + 1, 0, copy);
    state.current = i + 1; selectedId = null;
    state.acts.slideManage = true;
    save(); renderSlide(); renderThumbs(); renderInspector(); updateSwatches();
    Snd.pop(); toast('슬라이드를 복제했어요 📄', 1600);
    evaluateLevels();
  }

  function moveSlide(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= state.slides.length) return;
    pushUndo();
    var tmp = state.slides[i];
    state.slides[i] = state.slides[j];
    state.slides[j] = tmp;
    if (state.current === i) state.current = j;
    else if (state.current === j) state.current = i;
    state.acts.slideManage = true;
    save(); renderSlide(); renderThumbs(); renderInspector(); updateSwatches();
    Snd.click(); toast(dir < 0 ? '슬라이드를 위로 옮겼어요 ↑' : '슬라이드를 아래로 옮겼어요 ↓', 1400);
    evaluateLevels();
  }

  function deleteSlide(i) {
    if (state.slides.length <= 1) { toast('슬라이드는 최소 1장은 있어야 해요!', 1600); return; }
    pushUndo();
    state.slides.splice(i, 1);
    state.current = clamp(state.current > i ? state.current - 1 : state.current, 0, state.slides.length - 1);
    selectedId = null;
    save(); renderSlide(); renderThumbs(); renderInspector(); updateSwatches();
    Snd.click(); toast('슬라이드를 지웠어요 🗑', 1400);
    evaluateLevels();
  }

  function addText() {
    pushUndo();
    var slide = curSlide();
    var n = slide.elements.length;
    var elm = {
      id: newId(), type: 'text', text: TEXT_PLACEHOLDER,
      x: clamp(110 + (n % 4) * 30, 0, W - 440), y: clamp(80 + (n % 4) * 44, 0, H - 100),
      w: 420, size: 48, bold: false, italic: false, underline: false, align: 'left', font: 'jua',
      color: TEXT_COLORS[0], anim: 'none'
    };
    slide.elements.push(elm);
    selectedId = elm.id;
    save(); renderSlide(); renderThumbs(); renderInspector(); Snd.pop();
    evaluateLevels();
    var inp = $('#text-input');
    if (inp) { inp.focus(); try { inp.select(); } catch (e) {} }
  }

  function addSticker(kind) {
    if (!STICKERS[kind]) return;
    pushUndo();
    var slide = curSlide();
    var n = slide.elements.length;
    var size = 120;
    var elm = {
      id: newId(), type: 'sticker', kind: kind,
      x: clamp(480 - size / 2 + ((n % 4) - 1.5) * 70, 10, W - size - 10),
      y: clamp(270 - size / 2 + ((Math.floor(n / 4) % 3) - 1) * 54, 10, H - size - 10),
      size: size, anim: 'none'
    };
    slide.elements.push(elm);
    selectedId = elm.id;
    save(); renderSlide(); renderThumbs(); renderInspector();
    Snd.pop();
    evaluateLevels();
  }

  function addShape(kind) {
    var sk = shapeById(kind);
    pushUndo();
    var slide = curSlide();
    var n = slide.elements.length;
    var elm = {
      id: newId(), type: 'shape', kind: sk.id,
      x: clamp(Math.round((W - sk.w) / 2 + ((n % 5) - 2) * 26), 0, W - sk.w),
      y: clamp(Math.round((H - sk.h) / 2 + ((n % 4) - 1.5) * 22), 0, H - sk.h),
      w: sk.w, h: sk.h,
      fill: SHAPE_FILLS[n % SHAPE_FILLS.length], stroke: SHAPE_STROKES[0], anim: 'none'
    };
    slide.elements.push(elm);
    selectedId = elm.id;
    save(); renderSlide(); renderThumbs(); renderInspector();
    Snd.pop();
    toast('도형을 넣었어요! 오른쪽에서 색과 크기를 바꿔 봐요 🎨', 1800);
    evaluateLevels();
  }

  function addTable(rows) {
    rows = clamp(Number(rows) || 2, 2, 4);
    var cols = rows;
    pushUndo();
    var slide = curSlide();
    var n = slide.elements.length;
    var w = 480, h = rows * 64 + 20;
    var cells = [];
    for (var r = 0; r < rows; r++) { var row = []; for (var c = 0; c < cols; c++) row.push(''); cells.push(row); }
    var elm = {
      id: newId(), type: 'table',
      x: clamp(Math.round((W - w) / 2 + ((n % 5) - 2) * 20), 0, W - w),
      y: clamp(Math.round((H - h) / 2 + ((n % 4) - 1.5) * 16), 0, H - h),
      w: w, h: h, rows: rows, cols: cols, cells: cells, anim: 'none'
    };
    slide.elements.push(elm);
    selectedId = elm.id;
    save(); renderSlide(); renderThumbs(); renderInspector();
    Snd.pop();
    toast('표를 넣었어요! 칸을 눌러 글자를 써 보세요 ✏️', 2000);
    evaluateLevels();
  }

  function readImageFile(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var maxDim = 900;
          var sc = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          var cw = Math.max(1, Math.round((img.width || 320) * sc));
          var ch = Math.max(1, Math.round((img.height || 240) * sc));
          var c = document.createElement('canvas'); c.width = cw; c.height = ch;
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, cw, ch);
          var isPng = (file.type === 'image/png') || /\.png$/i.test(file.name || '');
          var url = c.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.86);
          cb({ src: url, w: cw, h: ch });
        } catch (e) { cb(null); }
      };
      img.onerror = function () { cb(null); };
      img.src = fr.result;
    };
    fr.onerror = function () { cb(null); };
    try { fr.readAsDataURL(file); } catch (e) { cb(null); }
  }

  function onPhotoFile(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.type && file.type.indexOf('image/') !== 0) { toast('사진 파일(이미지)만 넣을 수 있어요!', 1800); e.target.value = ''; return; }
    readImageFile(file, function (res) {
      if (!res) { toast('사진을 읽지 못했어요. 다른 사진으로 해 볼까요?', 2200); return; }
      pushUndo();
      var slide = curSlide();
      var n = slide.elements.length;
      var sc = Math.min(420 / res.w, 320 / res.h, 1);
      var w = Math.max(60, Math.round(res.w * sc)), h = Math.max(60, Math.round(res.h * sc));
      var elm = {
        id: newId(), type: 'image', src: res.src,
        x: clamp(Math.round((W - w) / 2 + ((n % 5) - 2) * 24), 0, W - w),
        y: clamp(Math.round((H - h) / 2 + ((n % 4) - 2) * 18), 0, H - h),
        w: w, h: h, anim: 'none'
      };
      slide.elements.push(elm);
      selectedId = elm.id;
      save(); renderSlide(); renderThumbs(); renderInspector();
      Snd.pop();
      toast('사진을 넣었어요! 끌어서 옮기고 모서리를 끌어 크기를 바꿔 봐요 🖼️', 2200);
      evaluateLevels();
    });
    e.target.value = '';
  }

  function setBackground(id) {
    var slide = curSlide();
    var bg = bgById(id);
    if (slide.bg === bg.id) { Snd.click(); return; }
    pushUndo();
    slide.bg = bg.id;
    if (bg.id !== 'white') state.acts.bg = true;
    save(); renderSlide(); renderThumbs(); updateSwatches();
    Snd.pop();
    evaluateLevels();
  }

  function requireText() {
    var elm = selectedElm();
    if (!elm || elm.type !== 'text') { toast('먼저 도화지의 글자를 눌러 선택해 주세요! 👆', 1600); return null; }
    return elm;
  }
  function refreshTextNode(elm) {
    var node = nodeFor(elm);
    if (!node) return;
    node.style.width = elm.w + 'px';
    node.style.fontSize = elm.size + 'px';
    node.style.color = elm.color;
    node.style.textAlign = elm.align;
    node.className = 'elem text font-' + elm.font + (elm.bold ? ' is-bold' : '') + (elm.italic ? ' is-italic' : '') + (elm.underline ? ' is-underline' : '') + (selectedId === elm.id ? ' selected' : '');
  }
  function changeTextSize(delta) {
    var elm = requireText(); if (!elm) return;
    pushUndo();
    elm.size = clamp(elm.size + delta, 24, 120);
    state.acts.textStyle = true;
    refreshTextNode(elm);
    $('#text-size-val').textContent = String(elm.size);
    save(); renderThumbs(); Snd.click();
    evaluateLevels();
  }
  function toggleTextFlag(flag) {
    var elm = requireText(); if (!elm) return;
    pushUndo();
    elm[flag] = !elm[flag];
    state.acts.textStyle = true;
    refreshTextNode(elm);
    updateToolStates(elm); save(); renderThumbs(); Snd.click();
    evaluateLevels();
  }
  function setTextAlign(a) {
    var elm = requireText(); if (!elm) return;
    if (elm.align === a) { Snd.click(); return; }
    pushUndo();
    elm.align = a;
    if (a === 'center') state.acts.alignCenter = true;
    refreshTextNode(elm);
    updateToolStates(elm); save(); renderThumbs(); Snd.click();
    evaluateLevels();
  }
  function setTextFont(f) {
    var elm = requireText(); if (!elm || !FONTS[f]) return;
    if (elm.font === f) return;
    pushUndo();
    elm.font = f;
    state.acts.textStyle = true;
    refreshTextNode(elm);
    updateToolStates(elm); save(); renderThumbs(); Snd.click();
    evaluateLevels();
  }
  function setTextColor(color) {
    var elm = requireText(); if (!elm) return;
    if (TEXT_COLORS.indexOf(color) < 0) return;
    pushUndo();
    elm.color = color;
    state.acts.textStyle = true;
    refreshTextNode(elm);
    updateToolStates(elm); save(); renderThumbs(); Snd.pop();
    evaluateLevels();
  }

  function changeStickerSize(delta) {
    var elm = selectedElm();
    if (!elm || elm.type !== 'sticker') return;
    pushUndo();
    elm.size = clamp(elm.size + delta, 48, 320);
    elm.x = clamp(elm.x, 0, Math.max(0, W - elm.size));
    elm.y = clamp(elm.y, 0, Math.max(0, H - elm.size));
    var node = nodeFor(elm); syncElemNode(node, elm);
    $('#sticker-size-val').textContent = String(elm.size);
    save(); renderThumbs(); Snd.click();
  }
  function changeShapeSize(factor) {
    var elm = selectedElm();
    if (!elm || elm.type !== 'shape') return;
    pushUndo();
    elm.w = clamp(Math.round(elm.w * factor), 48, 900);
    elm.h = clamp(Math.round(elm.h * factor), 48, 520);
    elm.x = clamp(elm.x, 0, Math.max(0, W - elm.w));
    elm.y = clamp(elm.y, 0, Math.max(0, H - elm.h));
    var node = nodeFor(elm); syncElemNode(node, elm);
    renderThumbs(); renderInspector(); save(); Snd.click();
  }
  function setShapeColor(kind, val) {
    var elm = selectedElm();
    if (!elm || elm.type !== 'shape') return;
    if (kind === 'fill' && SHAPE_FILLS.indexOf(val) < 0) return;
    if (kind === 'stroke' && SHAPE_STROKES.indexOf(val) < 0) return;
    pushUndo();
    if (kind === 'fill') elm.fill = val; else elm.stroke = val;
    state.acts.shapeColor = true;
    var node = nodeFor(elm);
    if (node) node.innerHTML = shapeSvg(elm.kind, elm.fill, elm.stroke) + (node.querySelector('.resize-handle') ? '' : '');
    // 내부 SVG를 새로 그렸으니 리사이즈 핸들을 다시 붙인다
    if (node) {
      var oldH = node.querySelector('.resize-handle');
      if (oldH) oldH.remove();
      var handle = document.createElement('div');
      handle.className = 'resize-handle'; handle.title = '끌어서 크기 바꾸기';
      node.appendChild(handle);
      attachResize(handle, node, elm);
    }
    renderThumbs(); renderInspector(); save(); Snd.pop();
    evaluateLevels();
  }
  function changeImageSize(factor) {
    var elm = selectedElm();
    if (!elm || elm.type !== 'image') return;
    pushUndo();
    var ratio = elm.h / Math.max(1, elm.w);
    var w = clamp(Math.round(elm.w * factor), 48, 900);
    var h = clamp(Math.round(w * ratio), 48, 520);
    elm.w = w; elm.h = h;
    elm.x = clamp(elm.x, 0, Math.max(0, W - elm.w));
    elm.y = clamp(elm.y, 0, Math.max(0, H - elm.h));
    var node = nodeFor(elm); syncElemNode(node, elm);
    renderThumbs(); renderInspector(); save(); Snd.click();
  }
  function changeTableSize(factor) {
    var elm = selectedElm();
    if (!elm || elm.type !== 'table') return;
    pushUndo();
    var fw = factor, fh = factor;
    elm.w = clamp(Math.round(elm.w * fw), 240, 900);
    elm.h = clamp(Math.round(elm.h * fh), 120, 520);
    elm.x = clamp(elm.x, 0, Math.max(0, W - elm.w));
    elm.y = clamp(elm.y, 0, Math.max(0, H - elm.h));
    var node = nodeFor(elm); syncElemNode(node, elm);
    renderThumbs(); renderInspector(); save(); Snd.click();
  }

  function setAnim(val) {
    var elm = selectedElm();
    if (!elm) return;
    val = sanitizeAnim(val);
    if ((elm.anim || 'none') === val) return;
    pushUndo();
    elm.anim = val;
    save(); renderThumbs(); renderInspector();
    if (val !== 'none') { Snd.ding(); toast('🎬 애니메이션: ' + ANIM_LABELS[val], 1500); }
    evaluateLevels();
  }

  function deleteSelected() {
    if (!selectedId) return;
    var slide = curSlide();
    var idx = -1;
    for (var i = 0; i < slide.elements.length; i++) if (slide.elements[i].id === selectedId) { idx = i; break; }
    if (idx < 0) { selectedId = null; renderInspector(); return; }
    pushUndo();
    slide.elements.splice(idx, 1);
    selectedId = null;
    save(); renderSlide(); renderThumbs(); renderInspector(); Snd.click();
    evaluateLevels();
  }

  /* ───────────────────────── 슬라이드 쇼 ───────────────────────── */
  function openShow() {
    if (!state.slides.length) return;
    showState.active = true; showState.index = 0; showState.celebrated = false;
    var ov = $('#show-overlay');
    ov.classList.add('open');
    ov.setAttribute('aria-hidden', 'false');
    document.body.classList.add('showing');
    renderShow();
    Snd.pop();
    requestFs();
    try { $('#show-exit').focus({ preventScroll: true }); } catch (e) {}
    if (!state.acts.show) { state.acts.show = true; save(); }
    evaluateLevels();
  }
  function requestFs() {
    try {
      var el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        var p = el.requestFullscreen();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
  }
  function closeShow() {
    if (!showState.active) return;
    showState.active = false;
    var ov = $('#show-overlay');
    ov.classList.remove('open');
    ov.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('showing');
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        var p = document.exitFullscreen();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
    Snd.click();
    try { $('#canvas-viewport').focus({ preventScroll: true }); } catch (e) {}
  }
  function fitPresent() {
    var vp = $('#present-viewport');
    if (!vp) return;
    var k = Math.min((vp.clientWidth - 28) / W, (vp.clientHeight - 20) / H, 1.6);
    if (!(k > 0.1)) k = 0.1;
    $('#present-inner').style.transform = 'scale(' + k + ')';
  }
  function renderShow() {
    var slide = state.slides[showState.index];
    var inner = $('#present-inner');
    inner.style.background = bgById(slide.bg).css;
    inner.innerHTML = '';
    var animIdx = 0;
    slide.elements.forEach(function (e) {
      var node = buildElem(e, { interactive: false, mode: 'present' });
      var anim = e.anim || 'none';
      if (anim !== 'none') {
        node.style.animationDelay = (animIdx * 160) + 'ms';
        animIdx++;
      }
      inner.appendChild(node);
    });
    if (!slide.elements.length) {
      var p = document.createElement('div'); p.className = 'present-empty'; p.textContent = '✨ 빈 슬라이드 ✨';
      inner.appendChild(p);
    }
    var total = state.slides.length;
    $('#show-counter').textContent = (showState.index + 1) + ' / ' + total;
    var dots = $('#show-dots'); dots.innerHTML = '';
    for (var i = 0; i < total; i++) {
      var d = document.createElement('span'); d.className = 'show-dot' + (i === showState.index ? ' on' : '');
      dots.appendChild(d);
    }
    $('#show-prev').disabled = showState.index === 0;
    var last = showState.index === total - 1;
    $('#show-next').textContent = last ? '🎉 끝내기' : '다음 ▶';
    $('#show-finale').classList.toggle('show', last);
    fitPresent();
    if (last && !showState.celebrated) {
      showState.celebrated = true;
      Confetti.rain(2600);
      Snd.fanfare();
      setTimeout(function () { Snd.applause(); }, 320);
    }
  }
  function advanceShow() {
    if (!showState.active) return;
    if (showState.index < state.slides.length - 1) {
      showState.index++;
      renderShow(); Snd.pop();
    } else {
      closeShow();
    }
  }
  function prevShow() {
    if (!showState.active) return;
    if (showState.index > 0) { showState.index--; renderShow(); Snd.click(); }
  }

  /* ───────────────────────── .pptx 저장 (PptxGenJS) ───────────────────────── */
  var exportBusy = false;
  function hex(color) { return String(color || '#000000').replace('#', '').toUpperCase(); }
  function svgToPng(svg, size) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        img.onload = function () {
          try {
            var c = document.createElement('canvas'); c.width = size; c.height = size;
            var ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, size, size);
            resolve(c.toDataURL('image/png'));
          } catch (e) { resolve(null); }
        };
        img.onerror = function () { resolve(null); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      } catch (e) { resolve(null); }
    });
  }
  function exportPptx() {
    if (exportBusy) return Promise.resolve(false);
    if (!window.PptxGenJS) {
      toast('PPT 저장 도구를 아직 불러오지 못했어요. 인터넷을 확인하고 잠시 뒤 다시 눌러 주세요!', 3200);
      return Promise.resolve(false);
    }
    exportBusy = true;
    var btn = $('#export-btn');
    if (btn) { btn.setAttribute('aria-busy', 'true'); btn.textContent = '⏳ 저장하는 중...'; }
    var kindSet = {};
    allElems().forEach(function (e) { if (e.type === 'sticker') kindSet[e.kind] = true; });
    var kindList = Object.keys(kindSet);
    return Promise.all(kindList.map(function (k) { return svgToPng(STICKERS[k].svg, 256); })).then(function (pngs) {
      var stickerPng = {};
      kindList.forEach(function (k, i) { stickerPng[k] = pngs[i]; });
      var pptx = new window.PptxGenJS();
      pptx.layout = 'LAYOUT_16x9';
      pptx.author = '채안'; pptx.company = '꼬마 PPT 스튜디오'; pptx.title = '채안이의 발표';
      var IN = 10 / W;
      var ST = pptx.ShapeType;
      var shapeType = { rect: ST.rect, circle: ST.ellipse, triangle: ST.triangle, bubble: ST.wedgeRoundRectCallout, arrow: ST.rightArrow };
      state.slides.forEach(function (sl) {
        var s = pptx.addSlide();
        s.background = { color: bgById(sl.bg).pptx || 'FFFFFF' };
        sl.elements.forEach(function (e) {
          try {
            if (e.type === 'text') {
              var txt = e.text || ' ';
              var perLine = Math.max(3, Math.floor(e.w / Math.max(12, e.size * 0.92)));
              var lines = 0;
              txt.split('\n').forEach(function (seg) { lines += Math.max(1, Math.ceil(seg.length / perLine)); });
              var hpx = Math.max(e.size * 1.5, lines * e.size * 1.3 + 8);
              s.addText(txt, {
                x: e.x * IN, y: e.y * IN, w: e.w * IN, h: Math.max(0.3, Math.min(hpx, H - e.y)) * IN,
                fontFace: (FONTS[e.font] || FONTS.jua).pptx, fontSize: Math.round(e.size * 0.75), color: hex(e.color),
                bold: !!e.bold, italic: !!e.italic, underline: e.underline ? { style: 'sng' } : undefined,
                align: e.align || 'left', valign: 'top', margin: 0, fit: 'none'
              });
            } else if (e.type === 'shape') {
              s.addShape(shapeType[e.kind] || ST.rect, {
                x: e.x * IN, y: e.y * IN, w: e.w * IN, h: e.h * IN,
                fill: { color: hex(e.fill) }, line: { color: hex(e.stroke), width: 2.5 }
              });
            } else if (e.type === 'sticker') {
              if (stickerPng[e.kind]) s.addImage({ data: stickerPng[e.kind], x: e.x * IN, y: e.y * IN, w: e.size * IN, h: e.size * IN });
            } else if (e.type === 'image') {
              s.addImage({ data: e.src, x: e.x * IN, y: e.y * IN, w: e.w * IN, h: e.h * IN });
            } else if (e.type === 'table') {
              var fs = Math.max(10, Math.min(18, Math.round((e.h / e.rows) * 0.28 * 0.75 * 1.5)));
              var rows = e.cells.map(function (row) {
                return row.map(function (t) {
                  return { text: t || ' ', options: { align: 'center', valign: 'middle', color: '4A3320' } };
                });
              });
              s.addTable(rows, {
                x: e.x * IN, y: e.y * IN, w: e.w * IN,
                colW: e.cells[0].map(function () { return (e.w * IN) / e.cols; }),
                rowH: (e.h * IN) / e.rows,
                fontFace: 'Noto Sans KR', fontSize: fs, color: '4A3320',
                fill: { color: 'FFFFFF' }, border: { type: 'solid', pt: 1, color: 'BFA57C' },
                margin: 0, valign: 'middle', align: 'center'
              });
            }
          } catch (err) { /* 개별 요소를 못 넣어도 저장은 계속 */ }
        });
      });
      return pptx.writeFile({ fileName: '채안이의_발표.pptx' });
    }).then(function () {
      state.acts.export = true;
      save(); evaluateLevels();
      toast('진짜 PPT 파일(.pptx)로 저장했어요! 📥 구글 드라이브에 올려 열어 보세요', 3400);
      Confetti.rain(2000); Snd.fanfare();
      return true;
    }).catch(function (err) {
      try { console.error('pptx export failed', err); } catch (e) {}
      toast('PPT 저장 중에 문제가 생겼어요. 다시 한 번 눌러 주세요!', 2600);
      return false;
    }).then(function (ok) {
      exportBusy = false;
      if (btn) { btn.removeAttribute('aria-busy'); btn.textContent = '📥 .pptx 파일 저장'; }
      return ok;
    });
  }

  /* ───────────────────────── 퀴즈 (아이콘 보물찾기 · 10문제 / 전체 30문제) ───────────────────────── */
  var quiz = { mode: '10', total: 10, i: 0, score: 0, locked: false, correct: false, results: [], questions: [], done: false, started: false };

  function shuffleArr(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function loadBest() {
    var out = { m10: 0, m30: 0 };
    try {
      var raw = localStorage.getItem(LS_QUIZ);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') { out.m10 = parseInt(o.m10, 10) || 0; out.m30 = parseInt(o.m30, 10) || 0; }
      }
    } catch (e) {}
    return out;
  }
  function saveBest(o) { try { localStorage.setItem(LS_QUIZ, JSON.stringify(o)); } catch (e) {} }
  function bestForMode(mode) { return loadBest()['m' + mode] || 0; }

  function buildRound(mode) {
    var conf = QUIZ_MODES[mode] || QUIZ_MODES['10'];
    var pool = shuffleArr(QUIZ_POOL.slice());
    var picked = pool.slice(0, Math.min(conf.n, pool.length));
    return picked.map(function (item) {
      var avoid = item.avoid || [];
      var cand = QUIZ_POOL.filter(function (x) { return x.id !== item.id && avoid.indexOf(x.id) < 0; });
      shuffleArr(cand);
      var opts = [item.id].concat(cand.slice(0, 3).map(function (x) { return x.id; }));
      shuffleArr(opts);
      return { id: item.id, opts: opts, answer: opts.indexOf(item.id) };
    });
  }

  function updateScore() {
    var s = $('#quiz-score'); if (s) s.textContent = String(quiz.score);
    var t = $('#quiz-total'); if (t) t.textContent = String(quiz.total);
    var b = $('#quiz-best');
    if (b) { var best = bestForMode(quiz.mode); b.textContent = best > 0 ? '최고 ⭐ ' + best + ' / ' + quiz.total : ''; }
  }
  function syncModeButtons() {
    $$('.mode-btn').forEach(function (b) {
      var on = b.dataset.mode === quiz.mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function renderQuizProgress() {
    var box = $('#quiz-progress'); if (!box) return;
    box.innerHTML = '';
    box.classList.toggle('dense', quiz.total > 12);
    for (var i = 0; i < quiz.total; i++) {
      var d = document.createElement('span');
      var cls = 'qdot';
      if (i < quiz.results.length) cls += quiz.results[i] ? ' done' : ' wrong';
      else if (i === quiz.i && !quiz.done) cls += ' now';
      d.className = cls;
      d.textContent = (i < quiz.results.length) ? (quiz.results[i] ? '✓' : '✕') : String(i + 1);
      box.appendChild(d);
    }
  }
  function startQuiz(mode) {
    var m = (mode === '30' || mode === '10') ? mode : (quiz.mode || '10');
    var conf = QUIZ_MODES[m];
    quiz = { mode: m, total: conf.n, i: 0, score: 0, locked: false, correct: false, results: [], questions: buildRound(m), done: false, started: true };
    $('#quiz-result').classList.add('hidden');
    $('#quiz-card').classList.remove('hidden');
    syncModeButtons();
    renderQuestion(); updateScore();
  }
  function renderQuestion() {
    var q = quiz.questions[quiz.i];
    var item = QUIZ_BY_ID[q.id];
    $('#q-num').textContent = '문제 ' + (quiz.i + 1) + ' / ' + quiz.total + (quiz.mode === '30' ? ' · 🏆 전체 마스터' : ' · ⚡ 가볍게');
    $('#q-text').innerHTML = item.q;
    var fb = $('#q-feedback'); fb.textContent = ''; fb.className = 'q-feedback';
    $('#q-praise').textContent = '';
    var next = $('#q-next');
    next.classList.add('hidden');
    next.textContent = quiz.i === quiz.total - 1 ? '🎉 결과 보기' : '다음 문제 ▶';
    var box = $('#choices'); box.innerHTML = '';
    q.opts.forEach(function (id, k) {
      var it = QUIZ_BY_ID[id];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'choice'; b.dataset.k = String(k); b.dataset.icon = id;
      b.setAttribute('aria-label', it.name);
      b.innerHTML = ICN[id] || '';
      b.addEventListener('click', function () { answerChoice(k, b); });
      box.appendChild(b);
    });
    renderQuizProgress();
    updateScore();
  }
  function addBadge(btn, ok) {
    var s = document.createElement('span');
    s.className = 'choice-badge ' + (ok ? 'ok' : 'no');
    s.textContent = ok ? '✓' : '✕';
    btn.appendChild(s);
  }
  function answerChoice(k, btn) {
    if (quiz.locked) return;
    var q = quiz.questions[quiz.i];
    var item = QUIZ_BY_ID[q.id];
    var all = $$('#choices .choice');
    quiz.locked = true;
    var next = $('#q-next');
    if (k === q.answer) {
      quiz.correct = true; quiz.score++;
      quiz.results.push(true);
      btn.classList.add('correct'); addBadge(btn, true);
      all.forEach(function (c, idx) { if (idx !== k) { c.classList.add('dim'); c.disabled = true; } });
      var praise = PRAISE[Math.floor(Math.random() * PRAISE.length)];
      $('#q-praise').textContent = praise;
      var fb = $('#q-feedback'); fb.innerHTML = '💡 ' + item.explain; fb.className = 'q-feedback show ok';
      Confetti.burstFromEl(btn, 40);
      Snd.ding(); Snd.pop();
    } else {
      quiz.correct = false;
      quiz.results.push(false);
      btn.classList.add('wrong'); addBadge(btn, false); btn.disabled = true;
      all.forEach(function (c, idx) {
        if (idx === q.answer) { c.classList.add('correct'); addBadge(c, true); }
        else if (idx !== k) { c.classList.add('dim'); c.disabled = true; }
      });
      var card = $('#quiz-card');
      card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      var fb2 = $('#q-feedback');
      fb2.innerHTML = '아쉬워요! 정답은 <b>' + item.name + '</b> 이에요. 💡 ' + item.explain;
      fb2.className = 'q-feedback show bad';
      $('#q-praise').textContent = '';
      Snd.wrong();
    }
    all.forEach(function (c) { c.disabled = true; });
    renderQuizProgress();
    updateScore();
    next.classList.remove('hidden');
    try { next.focus({ preventScroll: true }); } catch (e) {}
  }
  function nextQuestion() {
    if (!quiz.locked) return;
    if (quiz.i < quiz.total - 1) {
      quiz.i++; quiz.locked = false; quiz.correct = false;
      renderQuestion(); Snd.click();
    } else {
      finishQuiz();
    }
  }
  function finishQuiz() {
    quiz.done = true;
    var total = quiz.total;
    var allBest = loadBest();
    var key = 'm' + quiz.mode;
    var best = allBest[key] || 0;
    var isBest = quiz.score > best;
    if (isBest) { best = quiz.score; allBest[key] = best; saveBest(allBest); }
    $('#quiz-card').classList.add('hidden');
    var res = $('#quiz-result'); res.classList.remove('hidden');
    $('#res-score').textContent = String(quiz.score);
    $('#res-total').textContent = String(total);
    $('#res-mode').textContent = QUIZ_MODES[quiz.mode].label;
    var stars = '';
    for (var i = 0; i < total; i++) stars += i < quiz.score ? '★' : '☆';
    var rs = $('#res-stars'); rs.textContent = stars; rs.classList.toggle('dense', total > 12);
    var ratio = quiz.score / total;
    $('#res-medal').textContent = quiz.score === total ? '🏆' : ratio >= 0.9 ? '🥇' : ratio >= 0.6 ? '🥈' : '🌱';
    $('#res-msg').textContent = quiz.score === total ? '완벽해! 아이콘 박사 채안이! 🏆'
      : ratio >= 0.9 ? '정말 잘했어! 보물 박사님 🥇'
      : ratio >= 0.6 ? '멋져! 한 번 더 하면 만점! 🥈'
      : '좋아! 다시 하면 더 잘할 수 있어 🌱';
    $('#res-best').textContent = (quiz.mode === '30' ? '전체 30문제 ' : '10문제 ') + '최고 점수 ' + best + ' / ' + total + (isBest ? ' · 새 기록! 🎉' : '');
    renderQuizProgress(); updateScore();
    Confetti.rain(2800);
    Snd.fanfare();
    setTimeout(function () { Snd.applause(); }, 320);
  }

  /* ── 아이콘 도감 (30가지 한눈에 보기) ── */
  function buildIconBook() {
    var grid = $('#icon-book-grid'); if (!grid || grid.dataset.built) return;
    QUIZ_POOL.forEach(function (item, i) {
      var cell = document.createElement('div');
      cell.className = 'book-cell'; cell.dataset.icon = item.id;
      cell.innerHTML = '<span class="book-num">' + (i + 1) + '</span><span class="book-svg">' + (ICN[item.id] || '') + '</span><span class="book-name">' + item.name + '</span>';
      grid.appendChild(cell);
    });
    grid.dataset.built = '1';
  }
  function isIconBookOpen() { var o = $('#icon-book-overlay'); return !!(o && o.classList.contains('open')); }
  function openIconBook() {
    buildIconBook();
    var o = $('#icon-book-overlay'); if (!o) return;
    o.classList.add('open'); o.setAttribute('aria-hidden', 'false');
    Snd.pop();
  }
  function closeIconBook() {
    var o = $('#icon-book-overlay'); if (!o) return;
    o.classList.remove('open'); o.setAttribute('aria-hidden', 'true');
  }

  /* ───────────────────────── 구글 프레젠테이션 실전 미션 ───────────────────────── */
  var googleStamps = {};
  function loadGoogle() {
    googleStamps = {};
    try {
      var raw = localStorage.getItem(LS_GOOGLE);
      if (raw) {
        var a = JSON.parse(raw);
        if (Array.isArray(a)) a.forEach(function (n) { googleStamps[String(n)] = true; });
        else if (a && typeof a === 'object') Object.keys(a).forEach(function (k) { if (a[k]) googleStamps[String(k)] = true; });
      }
    } catch (e) {}
  }
  function saveGoogle() {
    try { localStorage.setItem(LS_GOOGLE, JSON.stringify(Object.keys(googleStamps).filter(function (k) { return googleStamps[k]; }))); } catch (e) {}
  }
  function googleCount() {
    return GOOGLE_MISSIONS.filter(function (m) { return googleStamps[String(m.n)]; }).length;
  }
  function renderGoogle() {
    var grid = $('#g-grid'); if (!grid) return;
    grid.innerHTML = '';
    GOOGLE_MISSIONS.forEach(function (m) {
      var on = !!googleStamps[String(m.n)];
      var card = document.createElement('article');
      card.className = 'g-card' + (on ? ' stamped' : '');
      card.dataset.step = String(m.n);
      var pathHtml = m.path.map(function (p) { return '<span>' + p + '</span>'; }).join('');
      card.innerHTML =
        '<div class="g-card-top"><span class="g-step">' + m.n + '단계</span><span class="g-ill">' + m.svg + '</span></div>' +
        '<h3 class="g-title">' + m.title + '</h3>' +
        '<div class="g-path">' + pathHtml + '</div>' +
        '<p class="g-desc">' + m.desc + '</p>' +
        '<button type="button" class="g-stamp-btn" data-step="' + m.n + '">' + (on ? '✅ 완료했어요! (누르면 취소)' : '✅ 완료 도장 찍기') + '</button>' +
        (on ? '<div class="g-stamp-mark">완료!</div>' : '');
      grid.appendChild(card);
    });
    $$('#g-grid .g-stamp-btn').forEach(function (b) {
      b.addEventListener('click', function () { toggleGoogleStamp(b.dataset.step); });
    });
    var count = googleCount(), total = GOOGLE_MISSIONS.length;
    var fill = $('#g-progress-fill'); if (fill) fill.style.width = Math.round(count / total * 100) + '%';
    var label = $('#g-progress-label'); if (label) label.textContent = '도장 ' + count + ' / ' + total;
    var done = $('#g-done'); if (done) done.classList.toggle('hidden', count < total);
  }
  function toggleGoogleStamp(step) {
    var k = String(step);
    var was = !!googleStamps[k];
    if (was) { delete googleStamps[k]; Snd.click(); }
    else { googleStamps[k] = true; Snd.ding(); }
    saveGoogle();
    renderGoogle();
    if (!was) {
      var card = $('#g-grid .g-card[data-step="' + k + '"]');
      if (card) Confetti.burstFromEl(card, 22);
      var count = googleCount(), total = GOOGLE_MISSIONS.length;
      if (count === total) {
        Confetti.rain(2800); Snd.fanfare();
        setTimeout(function () { Snd.applause(); }, 350);
        toast('🏆 8개 도장 완성! 구글 프레젠테이션 마스터!', 3200);
      } else {
        toast('도장 찍기 완료! ' + step + '단계 ✅ (' + count + ' / ' + total + ')', 1600);
      }
    }
  }

  /* ───────────────────────── 초기화·이벤트 ───────────────────────── */
  function buildStaticUI() {
    // 배경 스와치 (첫 번째 = 흰색 기본)
    var sw = $('#swatches');
    BACKGROUNDS.forEach(function (b) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch' + (b.id === 'white' ? ' white' : '');
      btn.dataset.bg = b.id;
      if (b.id !== 'white') btn.style.background = b.sw;
      btn.title = b.name;
      btn.setAttribute('aria-label', '배경: ' + b.name);
      btn.addEventListener('click', function () { setBackground(b.id); });
      sw.appendChild(btn);
    });
    // 글자 색 점 (리본 + 패널)
    ['#text-colors', '#insp-colors'].forEach(function (sel) {
      var box = $(sel); if (!box) return;
      TEXT_COLORS.forEach(function (c) {
        var d = document.createElement('button');
        d.type = 'button'; d.className = 'color-dot' + (c === '#FFFFFF' ? ' white' : '');
        d.dataset.color = c; d.style.background = c;
        d.setAttribute('aria-label', '글자 색 ' + c);
        d.addEventListener('click', function () { setTextColor(c); });
        box.appendChild(d);
      });
    });
    // 도형 채우기 / 테두리 색
    var sf = $('#shape-fills');
    SHAPE_FILLS.forEach(function (c) {
      var d = document.createElement('button');
      d.type = 'button'; d.className = 'color-dot'; d.dataset.fill = c; d.style.background = c;
      d.setAttribute('aria-label', '채우기 색 ' + c);
      d.addEventListener('click', function () { setShapeColor('fill', c); });
      sf.appendChild(d);
    });
    var ss = $('#shape-strokes');
    SHAPE_STROKES.forEach(function (c) {
      var d = document.createElement('button');
      d.type = 'button'; d.className = 'color-dot' + (c === '#FFFFFF' ? ' white' : ''); d.dataset.stroke = c; d.style.background = c;
      d.setAttribute('aria-label', '테두리 색 ' + c);
      d.addEventListener('click', function () { setShapeColor('stroke', c); });
      ss.appendChild(d);
    });
    // 스티커 버튼
    var st = $('#stickers');
    STICKER_KEYS.forEach(function (k) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'sticker-btn'; btn.dataset.kind = k;
      btn.title = STICKERS[k].name; btn.setAttribute('aria-label', STICKERS[k].name + ' 넣기');
      btn.innerHTML = STICKERS[k].svg;
      btn.addEventListener('click', function () { addSticker(k); });
      st.appendChild(btn);
    });
  }

  function isTypingTarget(t) {
    if (!t) return false;
    var tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable === true;
  }

  function bindEvents() {
    $('#sound-btn').addEventListener('click', function () { Snd.toggle(); });
    window.addEventListener('pointerdown', function () { Snd.unlock(); }, { once: true, passive: true });

    // 탭 전환
    $$('.tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = btn.dataset.tab; if (t === activeTab) return;
        activeTab = t; Snd.click();
        $$('.tab').forEach(function (b) {
          var on = b.dataset.tab === t;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        $('#tab-studio').classList.toggle('hidden', t !== 'studio');
        $('#tab-google').classList.toggle('hidden', t !== 'google');
        $('#tab-quiz').classList.toggle('hidden', t !== 'quiz');
        if (t === 'studio') {
          requestAnimationFrame(function () { updateScales(); renderThumbs(); });
        } else if (t === 'google') {
          renderGoogle();
        } else if (t === 'quiz' && !quiz.started) {
          startQuiz();
        }
      });
    });

    // 리본 도구
    $('#add-text').addEventListener('click', addText);
    $('#font-dec').addEventListener('click', function () { changeTextSize(-8); });
    $('#font-inc').addEventListener('click', function () { changeTextSize(8); });
    $('#bold-btn').addEventListener('click', function () { toggleTextFlag('bold'); });
    $('#italic-btn').addEventListener('click', function () { toggleTextFlag('italic'); });
    $('#underline-btn').addEventListener('click', function () { toggleTextFlag('underline'); });
    $('#align-left-btn').addEventListener('click', function () { setTextAlign('left'); });
    $('#align-center-btn').addEventListener('click', function () { setTextAlign('center'); });
    $('#align-right-btn').addEventListener('click', function () { setTextAlign('right'); });
    $('#font-select').addEventListener('change', function () { setTextFont(this.value); });
    $('#undo-btn').addEventListener('click', undo);
    $('#redo-btn').addEventListener('click', redo);

    $('#photo-btn').addEventListener('click', function () { $('#photo-input').click(); });
    $('#photo-input').addEventListener('change', onPhotoFile);
    $$('.shape-btn').forEach(function (b) {
      b.addEventListener('click', function () { addShape(b.dataset.shape); });
    });
    $('#add-table-2').addEventListener('click', function () { addTable(2); });
    $('#add-table-3').addEventListener('click', function () { addTable(3); });

    $('#export-btn').addEventListener('click', function () { exportPptx(); });
    $('#show-btn').addEventListener('click', openShow);
    $('#add-slide').addEventListener('click', addSlide);
    $('#delete-btn').addEventListener('click', deleteSelected);
    $('#delete-btn-insp').addEventListener('click', deleteSelected);

    // 인스펙터: 글자
    var textInputPushed = false;
    $('#text-input').addEventListener('input', function () {
      var elm = selectedElm();
      if (!elm || elm.type !== 'text') return;
      if (!textInputPushed) { textInputPushed = true; pushUndo(); }
      var t = this.value.slice(0, 40);
      elm.text = t;
      var node = nodeFor(elm);
      if (node) node.textContent = t;
      save(); renderThumbs(); evaluateLevels();
    });
    $('#text-input').addEventListener('blur', function () { textInputPushed = false; });
    $('#text-font').addEventListener('change', function () { setTextFont(this.value); });
    $('#size-dec').addEventListener('click', function () { changeTextSize(-8); });
    $('#size-inc').addEventListener('click', function () { changeTextSize(8); });
    $('#fmt-bold').addEventListener('click', function () { toggleTextFlag('bold'); });
    $('#fmt-italic').addEventListener('click', function () { toggleTextFlag('italic'); });
    $('#fmt-underline').addEventListener('click', function () { toggleTextFlag('underline'); });
    $('#align-left').addEventListener('click', function () { setTextAlign('left'); });
    $('#align-center').addEventListener('click', function () { setTextAlign('center'); });
    $('#align-right').addEventListener('click', function () { setTextAlign('right'); });

    // 인스펙터: 도형 / 스티커 / 사진 / 표
    $('#shape-dec').addEventListener('click', function () { changeShapeSize(0.88); });
    $('#shape-inc').addEventListener('click', function () { changeShapeSize(1.14); });
    $('#sticker-dec').addEventListener('click', function () { changeStickerSize(-20); });
    $('#sticker-inc').addEventListener('click', function () { changeStickerSize(20); });
    $('#image-dec').addEventListener('click', function () { changeImageSize(0.86); });
    $('#image-inc').addEventListener('click', function () { changeImageSize(1.16); });
    $('#table-dec').addEventListener('click', function () { changeTableSize(0.88); });
    $('#table-inc').addEventListener('click', function () { changeTableSize(1.12); });
    $('#anim-select').addEventListener('change', function () { setAnim(this.value); });

    // 도화지 빈 곳 클릭 → 선택 해제
    $('#canvas-viewport').addEventListener('pointerdown', function (e) {
      if (e.target === e.currentTarget || e.target.id === 'slide-inner' || (e.target.classList && e.target.classList.contains('empty-hint'))) deselect();
    });

    // 슬라이드 쇼
    $('#show-exit').addEventListener('click', closeShow);
    $('#show-prev').addEventListener('click', function (e) { e.stopPropagation(); prevShow(); });
    $('#show-next').addEventListener('click', function (e) { e.stopPropagation(); advanceShow(); });
    $('#present-viewport').addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.show-exit, .show-ctrl')) return;
      advanceShow();
    });
    $('#present-inner').addEventListener('animationend', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.elem') : null;
      if (el) el.dataset.animState = 'done';
    });

    // 퀴즈 (아이콘 보물찾기)
    $('#q-next').addEventListener('click', nextQuestion);
    $$('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { startQuiz(b.dataset.mode); Snd.pop(); });
    });
    $('#quiz-retry').addEventListener('click', function () { startQuiz(quiz.mode); Snd.pop(); });
    $('#quiz-go-studio').addEventListener('click', function () { $('#tab-btn-studio').click(); });
    $('#icon-book-btn').addEventListener('click', openIconBook);
    $('#icon-book-close').addEventListener('click', closeIconBook);
    $('#icon-book-overlay').addEventListener('click', function (e) { if (e.target === this) closeIconBook(); });

    // 키보드
    window.addEventListener('keydown', function (e) {
      if (showState.active) {
        if (e.key === 'Escape') { e.preventDefault(); closeShow(); }
        else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'Enter') { e.preventDefault(); advanceShow(); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prevShow(); }
        return;
      }
      if (isIconBookOpen()) {
        if (e.key === 'Escape') { e.preventDefault(); closeIconBook(); }
        return;
      }
      if (e.key === 'F5' && activeTab === 'studio') { e.preventDefault(); openShow(); return; }
      var mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z' || e.key === 'ㅋ')) {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (activeTab === 'studio') {
        if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) { e.preventDefault(); deleteSelected(); }
        else if (e.key === 'Escape' && selectedId) { deselect(); }
      }
    });

    // 리사이즈
    window.addEventListener('resize', function () { updateScales(); });
    if (window.ResizeObserver) {
      try {
        var ro = new ResizeObserver(function () { updateScales(); });
        ro.observe($('#stage-wrap'));
        ro.observe($('#canvas-viewport'));
      } catch (e) {}
    }
  }

  function init() {
    buildStaticUI();
    loadGoogle();
    bindEvents();
    renderSlide(); renderThumbs(); renderInspector(); updateSwatches(); updateIndicator();
    syncSoundBtn();
    renderGoogle();
    startQuiz();
    evaluateLevels({ silent: true });
    updateUndoBtns();
    updateScales();
    requestAnimationFrame(updateScales);
  }

  // 테스트용 훅 (화면에 보이지 않음)
  window.__chaeanPpt = {
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    getSelectedId: function () { return selectedId; },
    getQuiz: function () {
      var q = quiz.questions && quiz.questions[quiz.i];
      var best = loadBest();
      return {
        mode: quiz.mode, index: quiz.i, score: quiz.score, done: quiz.done, results: quiz.results.slice(), total: quiz.total,
        questionId: q ? q.id : null, options: q ? q.opts.slice() : [], answer: q ? q.answer : -1,
        best10: best.m10, best30: best.m30
      };
    },
    getQuizRound: function () {
      return quiz.questions.map(function (q) {
        var it = QUIZ_BY_ID[q.id];
        return { id: q.id, name: it.name, q: it.q, explain: it.explain, answer: q.answer, options: q.opts.slice() };
      });
    },
    getQuizPool: function () { return QUIZ_POOL.map(function (x) { return x.id; }); },
    getQuizIcons: function () { return Object.keys(ICN); },
    startQuiz: startQuiz,
    openIconBook: openIconBook, closeIconBook: closeIconBook, isIconBookOpen: isIconBookOpen,
    openShow: openShow, closeShow: closeShow, advanceShow: advanceShow, prevShow: prevShow,
    getLevel: function () { return { current: state.level, levels: JSON.parse(JSON.stringify(state.levels)), acts: JSON.parse(JSON.stringify(state.acts)) }; },
    getGoogle: function () { return GOOGLE_MISSIONS.map(function (m) { return { n: m.n, stamped: !!googleStamps[String(m.n)] }; }); },
    getHistory: function () { return { undo: undoStack.length, redo: redoStack.length }; },
    getShowAnims: function () {
      return $$('#present-inner .elem').map(function (n) {
        return { id: n.dataset.id, anim: n.dataset.anim || 'none', state: n.dataset.animState || '' };
      });
    },
    getAnimations: function () {
      try { return document.getAnimations().map(function (a) { return a.animationName || (a.effect && a.effect.target && a.effect.target.className) || ''; }); } catch (e) { return []; }
    },
    undo: undo, redo: redo, exportPptx: exportPptx, setLevel: setLevel, toggleGoogleStamp: toggleGoogleStamp,
    isPptxReady: function () { return !!window.PptxGenJS; },
    onPptxReady: function () {},
    hasAnimSupport: function () {
      try { return document.getAnimations !== undefined; } catch (e) { return false; }
    }
  };

  init();
})();
