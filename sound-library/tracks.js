/* ==========================================================================
   MOODBOX · tracks.js — 플레이리스트와 곡 목록
   --------------------------------------------------------------------------
   ▶ 새 곡을 추가하려면 (1줄 추가 + MP3 한 개):
       1) audio/ 폴더에 mp3 파일을 넣고
       2) 아래 TRACKS 배열에 한 줄만 추가하면 끝!

          { id: 'my-new-track', playlist: 'cafe-bgm',
            title: '새 곡 제목', sub: '한 줄 설명',
            src: 'audio/내-새-곡.mp3', dur: 120 },

      * dur 는 곡 길이(초). 비워 두어도 재생하면 실제 길이를 읽어요.
   ▶ 새 플레이리스트를 추가하려면 PLAYLISTS 배열에 한 블록을 추가하고
     TRACKS 에서 playlist: '새-아이디' 를 지정하면 됩니다.

   ▶ kind: 'live' 인 곡은 MP3 없이 브라우저가 실시간(Web Audio)으로
     무한히 만들어 내는 자연의 소리입니다 (engine 이름으로 구분).
   ========================================================================== */

const PLAYLISTS = [
  {
    id: 'dusk-jazz', name: '황혼 재즈', en: 'DUSK JAZZ', emoji: '🌇',
    accent: '#D08A45', mood: '재즈',
    desc: '노을 지는 창가, 피아노 트리오 재즈'
  },
  {
    id: 'cute-piano', name: '귀여운 피아노', en: 'CUTE PIANO', emoji: '🎹',
    accent: '#EE8FA9', mood: '피아노',
    desc: '발끝으로 몽글몽글, 사랑스러운 솔로 피아노'
  },
  {
    id: 'cleaning-pop', name: '청소 · 명랑한 팝', en: 'SUNNY POP', emoji: '🧹',
    accent: '#F0B93B', mood: '팝',
    desc: '집안일이 즐거워지는 햇살 가득 팝송'
  },
  {
    id: 'parasympathetic', name: '부교감 신경 · 릴랙스', en: 'SLOW BREATH', emoji: '🌬️',
    accent: '#4FA596', mood: '릴랙스',
    desc: '분당 60박자, 숨이 길어지는 차분한 소리'
  },
  {
    id: 'nature-seasons', name: '계절별 자연의 소리', en: 'SEASONS LIVE', emoji: '🍃',
    accent: '#6FA85C', mood: '자연',
    desc: '사계절 자연을 실시간으로, 끝없이'
  },
  {
    id: 'christmas-carol', name: '크리스마스 캐럴', en: 'HOLIDAY WALTZ', emoji: '🎄',
    accent: '#D4554C', mood: '캐럴',
    desc: '오르골과 썰매 종소리의 따뜻한 캐럴'
  },
  {
    id: 'cafe-bgm', name: '카페 연주곡', en: 'CAFÉ BGM', emoji: '☕',
    accent: '#BC855B', mood: '카페',
    desc: '어쿠스틱 기타와 보사노바, 오후의 카페'
  },
  {
    id: 'meditation', name: '명상곡', en: 'DEEP STILLNESS', emoji: '🧘',
    accent: '#7F82DA', mood: '명상',
    desc: '깊은 싱잉볼과 호흡 같은 울림'
  },
  {
    id: 'heart-sutra', name: '반야심경 무드', en: 'TEMPLE AIR', emoji: '🪷',
    accent: '#A47AC8', mood: '사찰',
    desc: '목탁과 범종, 고요한 사찰의 공기'
  }
];

const TRACKS = [
  /* ── 황혼 재즈 ─────────────────────────────────────────── */
  { id: 'quiet-lamp-at-dusk', playlist: 'dusk-jazz', title: 'Quiet Lamp at Dusk',
    sub: '보컬 · 피아노 트리오', src: 'audio/dusk-jazz-quiet-lamp-at-dusk.mp3', dur: 180 },
  { id: 'blue-hour-walk', playlist: 'dusk-jazz', title: 'Blue Hour Walk',
    sub: '피아노 트리오', src: 'audio/dusk-jazz-blue-hour-walk.mp3', dur: 179 },
  { id: 'rain-on-ivory', playlist: 'dusk-jazz', title: 'Rain on Ivory',
    sub: '피아노 트리오', src: 'audio/dusk-jazz-rain-on-ivory.mp3', dur: 177 },
  { id: 'last-light-home', playlist: 'dusk-jazz', title: 'Last Light Home',
    sub: '피아노 트리오', src: 'audio/dusk-jazz-last-light-home.mp3', dur: 180 },

  /* ── 귀여운 피아노 ─────────────────────────────────────── */
  { id: 'cute-daydream', playlist: 'cute-piano', title: '발끝으로 몽글몽글',
    sub: '귀여운 솔로 피아노 · 오리지널', src: 'audio/cute-piano-daydream.mp3', dur: 105 },

  /* ── 청소 · 명랑한 팝 ──────────────────────────────────── */
  { id: 'sunny-tidy-day', playlist: 'cleaning-pop', title: 'Sunny Tidy Day',
    sub: '명랑한 팝송 · 영어 보컬', src: 'audio/cleaning-pop-sunny-tidy.mp3', dur: 106 },

  /* ── 부교감 신경 · 릴랙스 ──────────────────────────────── */
  { id: 'slow-breath', playlist: 'parasympathetic', title: '천천히, 숨을 쉬어요',
    sub: '60 BPM · 앰비언트 펠트 피아노', src: 'audio/parasympathetic-slow-breath.mp3', dur: 106 },

  /* ── 계절별 자연의 소리 (실시간 무한 재생) ─────────────── */
  { id: 'spring-rain', playlist: 'nature-seasons', title: '봄날 창가의 가랑비',
    sub: '잔잔한 봄비 · 부드러운 창가 바람', kind: 'live', engine: 'springRain', dur: null },
  { id: 'summer-surf', playlist: 'nature-seasons', title: '여름 해변의 파도',
    sub: '밀려오고 빠지는 바다 물결', kind: 'live', engine: 'summerSurf', dur: null },
  { id: 'autumn-leaves', playlist: 'nature-seasons', title: '가을 숲의 바람과 낙엽',
    sub: '따뜻한 바람 · 바스락 낙엽 · 은은한 풍경 종', kind: 'live', engine: 'autumnLeaves', dur: null },
  { id: 'winter-fire', playlist: 'nature-seasons', title: '겨울밤 따뜻한 모닥불',
    sub: '지글지글 장작 타는 소리', kind: 'live', engine: 'winterFire', dur: null },

  /* ── 크리스마스 캐럴 ───────────────────────────────────── */
  { id: 'candlelight-waltz', playlist: 'christmas-carol', title: 'Candlelight Waltz',
    sub: '오르골 · 썰매 종 · 캐럴 왈츠', src: 'audio/christmas-carol-candlelight-waltz.mp3', dur: 105 },

  /* ── 카페 연주곡 ───────────────────────────────────────── */
  { id: 'window-seat-afternoon', playlist: 'cafe-bgm', title: '창가 자리의 오후',
    sub: '어쿠스틱 기타 · 보사노바', src: 'audio/cafe-bgm-afternoon-window.mp3', dur: 104 },

  /* ── 명상곡 ────────────────────────────────────────────── */
  { id: 'deep-stillness', playlist: 'meditation', title: '깊은 울림의 호흡',
    sub: '싱잉볼 · 딥 드론', src: 'audio/meditation-singing-bowls.mp3', dur: 108 },

  /* ── 반야심경 무드 ─────────────────────────────────────── */
  { id: 'temple-air', playlist: 'heart-sutra', title: '고요한 사찰의 공기',
    sub: '목탁 · 범종 · 명상 무드', src: 'audio/heart-sutra-temple-mood.mp3', dur: 105 }
];
