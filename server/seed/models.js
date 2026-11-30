// Parametrik 3D modellar. Shakllar: sph (ellipsoid), cyl, tor, tube (egri chiziq bo'ylab), box.
// p = joylashuv, r = burilish (gradus), s = masshtab, c = rang.
const S = (n, i, c, p, s, r = [0, 0, 0], g = {}) => ({ n, i, c, p, s, r, g: { t: 'sph', r: 1, ...g } })
const C = (n, i, c, p, g, r = [0, 0, 0]) => ({ n, i, c, p, s: [1, 1, 1], r, g: { t: 'cyl', ...g } })
const T = (n, i, c, pts, rad) => ({ n, i, c, p: [0, 0, 0], s: [1, 1, 1], r: [0, 0, 0], g: { t: 'tube', pts, rad } })

function spine() {
  const parts = []
  const regions = [
    ['Bo‘yin (C)', 7, 0.34, 0.2, '#e8dcc2', 'Bo‘yin umurtqalari: boshni ushlab turadi va harakatini ta’minlaydi. Jami 7 ta.'],
    ['Ko‘krak (Th)', 12, 0.4, 0.22, '#dfd0b0', 'Ko‘krak umurtqalari qovurg‘alar bilan bo‘g‘imlanadi. Jami 12 ta.'],
    ['Bel (L)', 5, 0.52, 0.3, '#d6c6a2', 'Bel umurtqalari eng yirik, tana og‘irligining asosiy qismini ko‘taradi. Jami 5 ta.'],
  ]
  let y = 3.2, idx = 0
  for (const [name, count, rad, h, color, info] of regions) {
    for (let k = 1; k <= count; k++) {
      const z = -Math.sin((idx / 24) * Math.PI * 2.1) * 0.35
      parts.push(C(`${name.split(' ')[0]} ${k}-umurtqa`, info, color, [0, y, z], { rt: rad, rb: rad, h }))
      parts.push(S(`${name.split(' ')[0]} ${k} — o‘siq`, info, color, [0, y, z - rad - 0.08], [0.09, 0.09, 0.2], [0, 0, 0], { r: 1 }))
      y -= h + 0.07; idx++
    }
  }
  parts.push(C('Dumg‘aza suyagi (S)', '5 ta umurtqaning qo‘shilishidan hosil bo‘lgan uchburchak suyak; chanoq bilan bo‘g‘imlanadi.', '#c9b78f', [0, y - 0.3, -0.2], { rt: 0.65, rb: 0.2, h: 1.0 }))
  return parts
}

export const models = [
  {
    slug: 'yurak', name: 'Yurak', category: 'Yurak-qon tomirlar sistemasi', emoji: '❤️', popular: 1,
    description: 'Qon aylanish tizimining markaziy organi. Qonni butun organizm bo‘ylab haydaydi.',
    parts: [
      S('Chap qorincha', 'Qonni aorta orqali butun tanaga haydaydi; devori eng qalin.', '#b83227', [0.18, -0.3, 0], [0.62, 0.95, 0.6]),
      S('O‘ng qorincha', 'Venoz qonni o‘pka arteriyasi orqali o‘pkaga haydaydi.', '#d9534f', [-0.48, -0.25, 0.28], [0.5, 0.85, 0.5]),
      S('Chap bo‘lmacha', 'O‘pka venalaridan oksigenlangan qonni qabul qiladi.', '#e57373', [0.55, 0.62, -0.25], [0.38, 0.36, 0.38]),
      S('O‘ng bo‘lmacha', 'Kovak venalardan venoz qonni qabul qiladi.', '#ef9a9a', [-0.68, 0.55, 0.0], [0.4, 0.4, 0.4]),
      T('Aorta', 'Tananing eng katta arteriyasi; oksigenlangan qonni tarqatadi.', '#a31515', [[0.05, 0.6, 0.1], [0.05, 1.15, 0.1], [0.35, 1.5, 0], [0.8, 1.3, -0.1], [0.9, 0.7, -0.35]], 0.17),
      T('O‘pka arteriyasi', 'Kislorodga kambag‘al qonni o‘pkaga olib boradi.', '#1565c0', [[-0.2, 0.55, 0.4], [-0.1, 1.0, 0.45], [-0.55, 1.35, 0.3]], 0.14),
      C('Yuqori kovak vena', 'Tananing yuqori qismidan qonni o‘ng bo‘lmachaga olib keladi.', '#1e88e5', [-0.82, 1.15, 0], { rt: 0.13, rb: 0.13, h: 1.0 }),
      C('Pastki kovak vena', 'Tananing pastki qismidan qonni yurakka qaytaradi.', '#1976d2', [-0.82, -0.45, -0.05], { rt: 0.14, rb: 0.14, h: 0.8 }),
      T('Toj arteriyasi (koronar)', 'Yurak mushagining o‘zini qon bilan ta’minlaydi; infarktda bu tomirlar tiqiladi.', '#ffd54f', [[0.0, 0.65, 0.55], [0.5, 0.15, 0.62], [0.55, -0.55, 0.45]], 0.05),
    ],
  },
  {
    slug: 'opka', name: 'O‘pka', category: 'Nafas olish sistemasi', emoji: '🫁', popular: 1,
    description: 'Gaz almashinuvi organi: kislorodni qonga o‘tkazadi, karbonat angidridni chiqaradi.',
    parts: [
      C('Traxeya', 'Havo yo‘li; xaftaga halqalardan tashkil topgan nay.', '#f0d9b5', [0, 1.35, 0], { rt: 0.13, rb: 0.13, h: 1.3 }),
      T('O‘ng bronx', 'Traxeyaning o‘ngga ketuvchi shoxi; kengroq va tikroq.', '#f0d9b5', [[0, 0.75, 0], [-0.4, 0.45, 0], [-0.75, 0.2, 0]], 0.1),
      T('Chap bronx', 'Traxeyaning chapga ketuvchi shoxi; uzunroq va yotiqroq.', '#f0d9b5', [[0, 0.75, 0], [0.45, 0.45, 0], [0.8, 0.2, 0]], 0.09),
      S('O‘ng o‘pka — yuqori bo‘lak', 'O‘ng o‘pka 3 bo‘lakdan iborat.', '#e8a0a8', [-0.85, 0.55, 0], [0.55, 0.65, 0.5]),
      S('O‘ng o‘pka — o‘rta bo‘lak', 'Eng kichik bo‘lak.', '#e59aa6', [-0.95, -0.1, 0.1], [0.55, 0.4, 0.5]),
      S('O‘ng o‘pka — pastki bo‘lak', 'Diafragmaga taqalib turadi.', '#df919f', [-0.85, -0.7, -0.05], [0.55, 0.6, 0.5]),
      S('Chap o‘pka — yuqori bo‘lak', 'Chap o‘pka 2 bo‘lakdan iborat.', '#e8a0a8', [0.85, 0.5, 0], [0.5, 0.75, 0.5]),
      S('Chap o‘pka — pastki bo‘lak', 'Yurak o‘rni tufayli chap o‘pka kichikroq.', '#df919f', [0.85, -0.55, -0.05], [0.5, 0.75, 0.5]),
    ],
  },
  {
    slug: 'bosh-miya', name: 'Bosh miya', category: 'Nerv sistemasi', emoji: '🧠', popular: 1,
    description: 'Markaziy asab tizimining boshqaruv markazi: fikrlash, xotira, harakat va sezgini boshqaradi.',
    parts: [
      S('Chap yarim shar', 'Odatda nutq va analitik fikrlash bilan bog‘liq.', '#e8b4b8', [-0.5, 0.25, 0.05], [0.55, 0.75, 1.05]),
      S('O‘ng yarim shar', 'Fazoviy idrok va ijodkorlik bilan bog‘liq.', '#eab9bc', [0.5, 0.25, 0.05], [0.55, 0.75, 1.05]),
      S('Peshona bo‘lagi', 'Rejalashtirish, qaror qabul qilish, harakat boshqaruvi.', '#f0c4c4', [0, 0.35, 0.85], [0.6, 0.5, 0.35]),
      S('Miyacha (serebellum)', 'Harakatlar muvozanati va muvofiqlashuvini ta’minlaydi.', '#c98b8b', [0, -0.55, -0.7], [0.85, 0.4, 0.5]),
      C('Miya ustuni', 'Nafas, yurak ritmi kabi hayotiy funksiyalarni boshqaradi.', '#e0c9a6', [0, -0.85, -0.2], { rt: 0.18, rb: 0.14, h: 1.0 }, [15, 0, 0]),
    ],
  },
  {
    slug: 'oshqozon', name: 'Oshqozon', category: 'Ovqat hazm qilish sistemasi', emoji: '🫃', popular: 1,
    description: 'Ovqatni kislota va fermentlar bilan hazm qiladigan mushakli organ.',
    parts: [
      T('Qizilo‘ngach', 'Ovqatni og‘izdan oshqozonga o‘tkazadi.', '#d98880', [[0.0, 1.9, 0], [0.05, 1.45, 0], [0.25, 1.1, 0.05]], 0.13),
      S('Fundus (tubi)', 'Oshqozonning yuqori gumbazsimon qismi; gaz to‘planadi.', '#e59866', [0.55, 0.85, 0], [0.45, 0.4, 0.4]),
      S('Tana (korpus)', 'Asosiy hazm qiluvchi qism; xlorid kislota va pepsin ajraladi.', '#e8a37a', [0.15, -0.05, 0], [0.75, 0.95, 0.6], [0, 0, 18]),
      C('Antrum (pilorik qism)', 'Ovqatni aralashtiradi va o‘n ikki barmoqli ichakka o‘tkazishga tayyorlaydi.', '#df8f5e', [-0.6, -0.7, 0], { rt: 0.28, rb: 0.4, h: 0.9 }, [0, 0, 80]),
      S('Pilorik sfinkter', 'Oshqozondan ichakka o‘tishni boshqaradigan halqasimon mushak.', '#b9553b', [-1.1, -0.65, 0], [0.18, 0.18, 0.18]),
      T('O‘n ikki barmoqli ichak', 'Ingichka ichakning boshlang‘ich qismi; o‘t va pankreatik shira shu yerga quyiladi.', '#f0b27a', [[-1.15, -0.7, 0], [-1.35, -1.1, 0], [-0.95, -1.5, 0], [-0.3, -1.4, 0]], 0.17),
    ],
  },
  {
    slug: 'jigar', name: 'Jigar', category: 'Ovqat hazm qilish sistemasi', emoji: '🟤', popular: 1,
    description: 'Eng yirik ichki bez: moddalar almashinuvi, zararsizlantirish va safro ishlab chiqarish.',
    parts: [
      S('O‘ng bo‘lak', 'Jigarning eng katta bo‘lagi.', '#8b3a2f', [-0.6, 0, 0], [1.3, 0.75, 0.9]),
      S('Chap bo‘lak', 'Kichikroq bo‘lak; oshqozon ustida joylashadi.', '#97443a', [0.95, 0.15, 0], [0.85, 0.5, 0.65]),
      S('O‘t pufagi', 'Safroni to‘playdi va quyultiradi.', '#4a8c3a', [-0.35, -0.7, 0.4], [0.22, 0.4, 0.22]),
      T('Umumiy o‘t yo‘li', 'Safroni o‘n ikki barmoqli ichakka olib boradi.', '#7dcea0', [[-0.2, -0.6, 0.35], [0.1, -1.0, 0.3], [0.25, -1.4, 0.2]], 0.06),
      T('Darvoza venasi', 'Ichaklardan qonni jigarga olib keladi.', '#1f618d', [[0.0, -0.2, 0.2], [0.2, -0.9, 0.3], [0.45, -1.4, 0.3]], 0.09),
    ],
  },
  {
    slug: 'umurtqa', name: 'Umurtqa pog‘onasi', category: 'Osteologiya', emoji: '🦴', popular: 0,
    description: 'Tananing tayanch o‘qi, orqa miyani himoya qiladi. Bo‘yin, ko‘krak va bel bo‘limlaridan iborat.',
    parts: spine(),
  },
  {
    slug: 'son-suyagi', name: 'Son suyagi', category: 'Osteologiya', emoji: '🦵', popular: 0,
    description: 'Inson skeletidagi eng uzun va eng mustahkam naysimon suyak.',
    parts: [
      C('Suyak tanasi (diafiz)', 'Suyakning uzun naysimon o‘rta qismi.', '#ece0c8', [0, 0, 0], { rt: 0.22, rb: 0.26, h: 3.0 }),
      S('Son suyagi boshi', 'Chanoq suyagi bilan bo‘g‘im hosil qiladi.', '#f3e9d4', [0.55, 1.75, 0], [0.4, 0.4, 0.4]),
      C('Son suyagi bo‘yni', 'Bosh va tanani bog‘laydi; keksalarda sinish xavfi yuqori.', '#e8dcc2', [0.3, 1.55, 0], { rt: 0.17, rb: 0.2, h: 0.7 }, [0, 0, 65]),
      S('Katta ko‘st (trochanter)', 'Mushaklar birikadigan do‘nglik.', '#e1d3b5', [-0.2, 1.5, 0], [0.22, 0.28, 0.25]),
      S('Medial kondil', 'Tizza bo‘g‘imini hosil qiladi.', '#f3e9d4', [-0.22, -1.65, 0], [0.32, 0.3, 0.32]),
      S('Lateral kondil', 'Tizza bo‘g‘imini hosil qiladi.', '#f3e9d4', [0.22, -1.65, 0], [0.32, 0.3, 0.32]),
    ],
  },
  {
    slug: 'buyrak', name: 'Buyrak', category: 'Ayirish sistemasi', emoji: '🫘', popular: 1,
    description: 'Qonni filtrlab siydik hosil qiladi, suv-tuz muvozanatini va qon bosimini boshqaradi.',
    parts: [
      S('Buyrak po‘stlog‘i', 'Nefronlarning filtrlovchi qismi joylashgan tashqi qavat.', '#a04040', [0, 0, 0], [0.75, 1.1, 0.55]),
      S('Buyrak darvozasi', 'Tomirlar va siydik yo‘li kiradigan chuqurcha.', '#5d2e2e', [0.62, 0, 0], [0.28, 0.5, 0.35]),
      S('Buyrak jomi', 'Siydik yig‘iladigan bo‘shliq.', '#f5b041', [0.48, -0.05, 0.05], [0.25, 0.3, 0.25]),
      S('Buyrak usti bezi', 'Adrenalin va kortizol ishlab chiqaradi.', '#f4d03f', [0.05, 1.3, 0], [0.4, 0.2, 0.3]),
      T('Siydik yo‘li (ureter)', 'Siydikni buyrakdan siydik pufagiga olib boradi.', '#f7dc6f', [[0.5, -0.2, 0], [0.55, -0.8, 0], [0.4, -1.4, 0], [0.45, -2.0, 0]], 0.08),
      T('Buyrak arteriyasi', 'Buyrakni qon bilan ta’minlaydi.', '#c0392b', [[0.6, 0.15, 0.1], [1.0, 0.25, 0.2], [1.4, 0.25, 0.2]], 0.08),
      T('Buyrak venasi', 'Filtrlangan qonni olib chiqadi.', '#2e86c1', [[0.6, 0.0, -0.1], [1.0, 0.05, -0.2], [1.4, 0.05, -0.2]], 0.09),
    ],
  },
  {
    slug: 'siydik-pufagi', name: 'Siydik pufagi', category: 'Ayirish sistemasi', emoji: '💧', popular: 0,
    description: 'Siydikni vaqtincha saqlaydigan mushakli xaltasimon organ (hajmi taxminan 300–500 ml).',
    parts: [
      S('Detruzor (pufak tanasi)', 'Siydik chiqarishda qisqaradigan silliq mushak devori.', '#f1948a', [0, 0, 0], [1, 0.9, 1]),
      T('O‘ng ureter', 'Siydikni o‘ng buyrakdan olib keladi.', '#f7dc6f', [[0.7, 0.7, 0], [0.9, 1.3, 0], [0.8, 2.0, 0]], 0.07),
      T('Chap ureter', 'Siydikni chap buyrakdan olib keladi.', '#f7dc6f', [[-0.7, 0.7, 0], [-0.9, 1.3, 0], [-0.8, 2.0, 0]], 0.07),
      C('Siydik chiqarish kanali (uretra)', 'Siydikni tashqariga chiqaradi.', '#e6b0aa', [0, -1.15, 0], { rt: 0.12, rb: 0.12, h: 0.7 }),
      S('Ichki sfinkter', 'Siydikni ushlab turuvchi halqasimon mushak.', '#b9553b', [0, -0.85, 0], [0.2, 0.12, 0.2]),
    ],
  },
]
