// Klinik keyslar. Har bir qadam: q (savol), a (to'g'ri javob), w (3 ta noto'g'ri), e (izoh).
// Variantlar tartibi serverda deterministik aralashtiriladi, to'g'ri javob indeksi faqat serverda saqlanadi.
export const cases = [
  {
    slug: 'pnevmoniya', title: 'Pnevmoniya', organ: 'Nafas tizimi', icon: 'lungs', color: 'blue',
    duration: '5–7 daqiqa', level: 'O‘rtacha', reward: 150, pro: 0,
    intro: '34 yoshli erkak 3 kundan beri 39°C isitma, yiringli balg‘amli yo‘tal va o‘ng ko‘krak qafasida nafas olganda kuchayadigan og‘riqdan shikoyat qiladi. Ko‘rikda: nafas soni 22/daq, SpO₂ 94%, o‘ng pastki bo‘limda krepitatsiya va perkutor tovush bo‘g‘iqlashgan.',
    steps: [
      { q: 'Birinchi navbatda qaysi tadqiqot o‘tkaziladi?', a: 'Ko‘krak qafasi rentgenografiyasi', w: ['EKG', 'Spirometriya', 'Qorin bo‘shlig‘i UTT'], e: 'Pnevmoniya tashxisi klinik ko‘rik va o‘pkadagi infiltrativ soyani rentgenografiyada ko‘rish bilan tasdiqlanadi.' },
      { q: 'Eng ehtimol tashxis qaysi?', a: 'O‘tkir o‘ng tomonlama pnevmoniya', w: ['Pnevmotoraks', 'Qovurg‘alararo nevralgiya', 'Bronxial astma xuruji'], e: 'Isitma, yiringli balg‘am, plevral og‘riq, krepitatsiya va bo‘g‘iq perkutor tovush — o‘pka to‘qimasining yallig‘lanishi (zichlashuvi) belgilari.' },
      { q: 'Sog‘lom kattalarda ambulator davolashda empirik antibiotik tanlovi qanday?', a: 'Amoksitsillin', w: ['Gentamitsin', 'Metronidazol', 'Nistatin'], e: 'Jamiyatda orttirilgan yengil pnevmoniyada birinchi qator preparat — amoksitsillin (zarur bo‘lsa makrolid bilan).' },
    ],
  },
  {
    slug: 'yurak-yetishmovchiligi', title: 'Yurak yetishmovchiligi', organ: 'Yurak-qon tizimi', icon: 'heart', color: 'purple',
    duration: '7–10 daqiqa', level: 'Murakkab', reward: 200, pro: 0,
    intro: '68 yoshli ayol uzoq yillar gipertoniya bilan kasallangan. So‘nggi oylarda zinadan chiqishda hansirash, oyoqlarda shish paydo bo‘lgan, kechasi yostiqni baland qo‘yib yotadi. Ko‘rikda: pastki o‘pka bo‘limlarida nam xirillashlar, bo‘yin venalari kengaygan, jigar kattalashgan, boldirlarda shish.',
    steps: [
      { q: 'Bemorning kechasi yostiqni baland qo‘yib yotishi qanday nomlanadi?', a: 'Ortopnoe', w: ['Disfagiya', 'Poliuriya', 'Oligouriya'], e: 'Ortopnoe — gorizontal holatda hansirash kuchayishi; chap qorincha yetishmovchiligi uchun xos.' },
      { q: 'Tashxisni tasdiqlash uchun eng informativ asbobiy usul qaysi?', a: 'Exokardiografiya', w: ['Gastroskopiya', 'Spirometriya', 'Elektroneyromiografiya'], e: 'Exo-KG chiqarish fraksiyasini, klapanlar va devor harakatini baholaydi.' },
      { q: 'Shish va dimlanishni kamaytirish uchun qaysi dori guruhi tanlanadi?', a: 'Sirtmoqli diuretiklar (furosemid)', w: ['Antibiotiklar', 'Antigistamin preparatlar', 'Proton nasosi ingibitorlari'], e: 'Diuretiklar hajmiy yuklamani kamaytirib, shish va hansirashni yengillashtiradi.' },
    ],
  },
  {
    slug: 'gastrit', title: 'Gastrit', organ: 'Ovqat hazm tizimi', icon: 'stomach', color: 'red',
    duration: '3–5 daqiqa', level: 'Oson', reward: 100, pro: 0,
    intro: '27 yoshli talaba imtihon davrida qahvani ko‘p ichgan, ovqatlanish tartibsiz. Epigastriyada achishuvchi og‘riq, ko‘ngil aynishi, ovqatdan keyin og‘irlik hissi bor. Alarm belgilar (qon qusish, vazn yo‘qotish) yo‘q.',
    steps: [
      { q: 'Tashxisni eng aniq tasdiqlaydigan usul qaysi?', a: 'FEGDS biopsiya bilan', w: ['Ko‘krak qafasi rentgeni', 'EKG', 'Siydikning umumiy tahlili'], e: 'Endoskopiya shilliq qavat holatini ko‘rsatadi, biopsiya esa gistologiya va H. pylori aniqlash imkonini beradi.' },
      { q: 'Gastritning eng keng tarqalgan infeksion sababi qaysi?', a: 'Helicobacter pylori', w: ['Escherichia coli', 'Staphylococcus aureus', 'Candida albicans'], e: 'H. pylori surunkali gastrit va yara kasalligining asosiy infeksion omili.' },
      { q: 'Dastlabki tavsiya qaysi?', a: 'Parhez va proton nasosi ingibitori', w: ['Zudlik bilan jarrohlik', 'Bir hafta to‘liq och qolish', 'Faqat og‘riq qoldiruvchi NSAID'], e: 'Qo‘zg‘atuvchilarni (qahva, achchiq, spirt) cheklash va kislotani kamaytiruvchi terapiya birinchi qadam.' },
    ],
  },
  {
    slug: 'miokard-infarkti', title: 'O‘tkir miokard infarkti', organ: 'Yurak-qon tizimi', icon: 'heart', color: 'purple',
    duration: '7–10 daqiqa', level: 'Murakkab', reward: 220, pro: 1,
    intro: '58 yoshli chekuvchi erkak 40 daqiqadan beri ko‘krak ortida siquvchi og‘riq sezmoqda, og‘riq chap qo‘lga va jag‘ga tarqaladi, sovuq ter bosgan. Nitroglitserin yordam bermadi. EKG: V1–V4 tarmoqlarida ST segmenti ko‘tarilgan.',
    steps: [
      { q: 'EKG o‘zgarishlari yurakning qaysi hududidagi shikastlanishni ko‘rsatadi?', a: 'Oldingi devor (LAD havzasi)', w: ['Pastki (diafragmal) devor', 'Orqa devor', 'O‘ng qorincha'], e: 'V1–V4 tarmoqlari old devor va qorinchalararo to‘siqni aks ettiradi; ko‘pincha chap oldingi pastga tushuvchi arteriya (LAD) zararlanadi.' },
      { q: 'Zudlik bilan baholanadigan eng xos biomarker qaysi?', a: 'Yurak troponini', w: ['Amilaza', 'Kreatinin', 'Bilirubin'], e: 'Troponin — kardiomiotsit shikastlanishining eng sezgir va spetsifik markeri.' },
      { q: 'ST ko‘tarilishli infarktda asosiy davolash qanday?', a: 'Imkon qadar tez perkutan koronar aralashuv (PCI)', w: ['Faqat yotoq rejimi', 'Antibiotik kursi', 'Plevral punksiya'], e: 'Reperfuziya (PCI yoki tromboliz) qanchalik erta bo‘lsa, miokard shunchalik ko‘p saqlanadi.' },
    ],
  },
  {
    slug: 'arterial-gipertenziya', title: 'Arterial gipertenziya', organ: 'Yurak-qon tizimi', icon: 'heart', color: 'purple',
    duration: '3–5 daqiqa', level: 'Oson', reward: 100, pro: 0,
    intro: '52 yoshli erkak ensa sohasidagi bosh og‘rig‘idan shikoyat qiladi. Qabulxonada ketma-ket ikki bor o‘lchanganda AQB 165/100 mm sm. ust. Oilaviy anamnezda gipertoniya bor, ortiqcha vazn va tuzni ko‘p iste’mol qiladi.',
    steps: [
      { q: 'Ofisda qayta o‘lchashda arterial gipertenziya tashxisi uchun asosiy mezon qaysi?', a: 'AQB ≥ 140/90 mm sm. ust.', w: ['AQB ≥ 120/80 mm sm. ust.', 'AQB ≥ 100/60 mm sm. ust.', 'AQB ≥ 110/70 mm sm. ust.'], e: 'Ofis o‘lchovlarida ≥140/90 gipertenziya mezonlaridan biri sanaladi.' },
      { q: 'Hayot tarzi bo‘yicha qaysi tavsiya to‘g‘ri?', a: 'Tuz iste’molini kamaytirish va vaznni tushirish', w: ['Tuz iste’molini oshirish', 'Jismoniy harakatni butunlay to‘xtatish', 'Spirtli ichimliklarni ko‘paytirish'], e: 'Tuzni cheklash, vazn kamaytirish va harakat — bosimni dorisiz ham pasaytiradi.' },
      { q: 'Birinchi qator antigipertenziv guruhlardan qaysi biri?', a: 'AAF ingibitorlari / ARB', w: ['Opioidlar', 'Benzodiazepinlar', 'Antibiotiklar'], e: 'AAF ingibitorlari yoki ARB, kalsiy kanallari blokatorlari va tiazid diuretiklar — asosiy guruhlar.' },
    ],
  },
  {
    slug: 'bronxial-astma', title: 'Bronxial astma', organ: 'Nafas tizimi', icon: 'lungs', color: 'blue',
    duration: '5–7 daqiqa', level: 'O‘rtacha', reward: 150, pro: 0,
    intro: '19 yoshli qiz bahorda, gullash davrida xurujli nafas qisilishi, kechasi yo‘tal va ko‘krakda “hushtak” tovushidan shikoyat qiladi. Allergik rinit anamnezda bor. Xuruj bir necha daqiqada o‘zi yoki ingalyatordan keyin o‘tadi.',
    steps: [
      { q: 'Auskultatsiyada eng xos topilma qaysi?', a: 'Quruq hushtaksimon xirillashlar', w: ['Plevra ishqalanish shovqini', 'Krepitatsiya', 'Nafas tovushining to‘liq yo‘qligi (pnevmotoraks)'], e: 'Bronxlar torayishi natijasida ekspiratsiyada quruq hushtaksimon xirillashlar eshitiladi.' },
      { q: 'Obstruksiyaning qaytarilishini tasdiqlovchi tadqiqot qaysi?', a: 'Spirometriya (bronxodilatator sinovi bilan)', w: ['Qorin UTT', 'Koloskopiya', 'EEG'], e: 'Bronxodilatatordan keyin OFV₁ ning oshishi astma uchun xos.' },
      { q: 'Xurujni to‘xtatish uchun birinchi tanlov dori qaysi?', a: 'Qisqa ta’sirli β₂-agonist (salbutamol)', w: ['Antibiotik', 'Diuretik', 'Antikoagulyant'], e: 'Salbutamol tez bronxodilatatsiya beradi.' },
    ],
  },
  {
    slug: 'otkir-appenditsit', title: 'O‘tkir appenditsit', organ: 'Ovqat hazm tizimi', icon: 'stomach', color: 'red',
    duration: '5–7 daqiqa', level: 'O‘rtacha', reward: 150, pro: 0,
    intro: '21 yoshli yigitda og‘riq dastlab kindik atrofida paydo bo‘lgan, 6 soatdan keyin o‘ng yonbosh sohasiga ko‘chgan. Ko‘ngil aynishi, harorat 37,8°C. Qorin palpatsiyasida o‘ng yonbosh sohasida og‘riq va mushaklar tarangligi.',
    steps: [
      { q: 'Og‘riqning epigastriy/kindikdan o‘ng yonboshga ko‘chishi qaysi simptom?', a: 'Kocher–Volkovich simptomi', w: ['Merfi simptomi', 'Pasternatskiy simptomi', 'Ortner simptomi'], e: 'Kocher–Volkovich simptomi appenditsit uchun klassik hisoblanadi.' },
      { q: 'Shchetkin–Blumberg simptomi nimani bildiradi?', a: 'Qorin pardasining tirnalishini', w: ['Buyrak sanchig‘ini', 'O‘t pufagi yallig‘lanishini', 'Ichak tutilishini'], e: 'Palpatsiyadan keyin qo‘lni tez olganda og‘riqning kuchayishi — peritoneal tirnalish belgisi.' },
      { q: 'To‘g‘ri taktika qaysi?', a: 'Shoshilinch appendektomiya', w: ['Uyda kuzatish va parhez', 'Faqat spazmolitik berish', 'Rejali (bir oydan keyin) operatsiya'], e: 'O‘tkir appenditsitda perforatsiya xavfi tufayli shoshilinch jarrohlik aralashuvi zarur.' },
    ],
  },
  {
    slug: 'ishemik-insult', title: 'Ishemik insult', organ: 'Asab tizimi', icon: 'brain', color: 'purple',
    duration: '7–10 daqiqa', level: 'Murakkab', reward: 220, pro: 1,
    intro: '71 yoshli erkakda bir soat avval to‘satdan o‘ng qo‘l va oyoqda zaiflik, nutq buzilishi va yuzning o‘ng tomoni osilib qolishi paydo bo‘lgan. Anamnezda bo‘lmachalar fibrillyatsiyasi mavjud, antikoagulyant qabul qilmagan.',
    steps: [
      { q: 'Zudlik bilan o‘tkaziladigan birinchi tasviriy tadqiqot qaysi?', a: 'Bosh miya KT (kontrastsiz)', w: ['Lumbal punksiya', 'EEG', 'Bosh suyagi rentgeni'], e: 'Kontrastsiz KT qon quyilishini inkor etadi va davolash taktikasini belgilaydi.' },
      { q: 'Eng ehtimol patogenetik sabab qaysi?', a: 'Kardiogen emboliya', w: ['Qandli diabet komasi', 'Meningit', 'Epilepsiya xuruji'], e: 'Bo‘lmachalar fibrillyatsiyasida chap bo‘lmachada tromb hosil bo‘lib, miya arteriyasini emboliya qilishi mumkin.' },
      { q: 'Tromboliz uchun “terapevtik oyna” odatda qancha?', a: 'Simptomlar boshlanganidan 4,5 soat gacha', w: ['24 soat', '72 soat', '1 hafta'], e: 'Tizimli tromboliz odatda simptomlar boshlanganidan 4,5 soat ichida o‘tkaziladi.' },
    ],
  },
  {
    slug: 'migren', title: 'Migren', organ: 'Asab tizimi', icon: 'brain', color: 'purple',
    duration: '5–7 daqiqa', level: 'O‘rtacha', reward: 150, pro: 0,
    intro: '26 yoshli ayol bir tomonlama pulsatsiyalanuvchi bosh og‘rig‘idan shikoyat qiladi: yorug‘lik va shovqinga chidab bo‘lmaydi, ko‘ngil aynishi bor. Xurujdan oldin ko‘z oldida miltillovchi nuqtalar paydo bo‘ladi. Xuruj 4–72 soat davom etadi.',
    steps: [
      { q: 'Eng ehtimol tashxis qaysi?', a: 'Aura bilan migren', w: ['Klaster bosh og‘rig‘i', 'Taranglik tipidagi bosh og‘riq', 'Subaraxnoidal qon quyilish'], e: 'Bir tomonlama pulsatsiyalanuvchi og‘riq, fotofobiya, ko‘ngil aynishi va aura — migren uchun xos.' },
      { q: 'Xurujni bartaraf etishda qaysi usullar qo‘llaniladi?', a: 'NSAID yoki triptanlar', w: ['Antibiotiklar', 'Insulin', 'Statinlar'], e: 'Yengil-o‘rtacha xurujda NSAID, og‘irroq xurujda triptanlar qo‘llaniladi.' },
      { q: 'Qaysi holat “qizil bayroq” bo‘lib, zudlik bilan tekshiruv talab qiladi?', a: 'Hayotdagi eng kuchli, to‘satdan boshlangan “momaqaldiroq” og‘riq', w: ['Har oyda takrorlanuvchi bir tomonlama og‘riq', 'Yorug‘likka sezgirlik', 'Ko‘ngil aynishi'], e: 'To‘satdan boshlangan eng kuchli og‘riq subaraxnoidal qon quyilishni istisno qilishni talab qiladi.' },
    ],
  },
  {
    slug: 'otkir-pielonefrit', title: 'O‘tkir pielonefrit', organ: 'Siydik-tanosil tizimi', icon: 'kidney', color: 'green',
    duration: '5–7 daqiqa', level: 'O‘rtacha', reward: 150, pro: 0,
    intro: '29 yoshli ayol 3 kun oldin siyganda achishish sezgan, keyin harorat 39°C ga ko‘tarilgan, o‘ng bel sohasida og‘riq paydo bo‘lgan. Pasternatskiy simptomi o‘ng tomonda musbat.',
    steps: [
      { q: 'Eng ehtimol tashxis qaysi?', a: 'O‘tkir pielonefrit', w: ['Gastrit', 'Pnevmoniya', 'Oshqozon yarasi'], e: 'Dizurik shikoyatlar, isitma, bel og‘rig‘i va musbat Pasternatskiy simptomi — yuqori siydik yo‘llari infeksiyasi.' },
      { q: 'Qaysi laborator tekshiruv zarur?', a: 'Siydik umumiy tahlili va bakteriologik ekma', w: ['Faqat najas tahlili', 'Qon guruhi', 'Balg‘am sitologiyasi'], e: 'Ekma qo‘zg‘atuvchini va antibiotiklarga sezuvchanlikni aniqlaydi.' },
      { q: 'Eng ko‘p uchraydigan qo‘zg‘atuvchi qaysi?', a: 'Escherichia coli', w: ['Streptococcus pneumoniae', 'Helicobacter pylori', 'Mycobacterium tuberculosis'], e: 'Siydik yo‘llari infeksiyalarining ko‘pchiligi E. coli tufayli.' },
    ],
  },
  {
    slug: 'buyrak-sanchigi', title: 'Buyrak sanchig‘i', organ: 'Siydik-tanosil tizimi', icon: 'kidney', color: 'green',
    duration: '3–5 daqiqa', level: 'Oson', reward: 100, pro: 0,
    intro: '40 yoshli erkak to‘satdan chap bel sohasida juda kuchli xurujsimon og‘riqdan shikoyat qiladi. Og‘riq chov va jinsiy a’zoga tarqaladi, bemor bezovta, o‘zi uchun joy topa olmaydi. Siydikda qon (gematuriya) aniqlangan.',
    steps: [
      { q: 'Eng ehtimol tashxis qaysi?', a: 'Buyrak sanchig‘i (siydik-tosh kasalligi)', w: ['Gastrit', 'Pnevmoniya', 'Migren'], e: 'Xurujsimon bel og‘rig‘i, chovga tarqalishi va gematuriya — siydik yo‘lidagi tosh uchun xos.' },
      { q: 'Birinchi tanlov tasviriy tadqiqot qaysi?', a: 'Buyrak va siydik yo‘llari UTT / kontrastsiz KT', w: ['Ko‘krak qafasi rentgeni', 'EEG', 'Koloskopiya'], e: 'UTT va kontrastsiz KT toshni va obstruksiyani aniqlaydi.' },
      { q: 'Og‘riqni bartaraf etish uchun nima beriladi?', a: 'NSAID (diklofenak/ketorolak) va spazmolitik', w: ['Antikoagulyant', 'Antigistamin', 'Proton nasosi ingibitori'], e: 'NSAID va spazmolitiklar siydik yo‘li spazmini va og‘riqni kamaytiradi.' },
    ],
  },
  {
    slug: 'oshqozon-yarasi-qon-ketishi', title: 'Oshqozon yarasidan qon ketish', organ: 'Ovqat hazm tizimi', icon: 'stomach', color: 'red',
    duration: '7–10 daqiqa', level: 'Murakkab', reward: 200, pro: 1,
    intro: '55 yoshli erkak uzoq vaqt NSAID qabul qilgan. “Qahva quyqasi” rangli qusish va qora, suyuq najas bor. AQB 90/60, yurak urishi 112/daq, terisi oqargan.',
    steps: [
      { q: 'Qora, suyuq, o‘tkir hidli najas qanday nomlanadi?', a: 'Melena', w: ['Gematuriya', 'Steatoreya', 'Akholiya'], e: 'Melena — yuqori ovqat hazm trakti qon ketishining belgisi.' },
      { q: 'Birinchi shoshilinch chora qaysi?', a: 'Vena yo‘li ochish va infuziya bilan gemodinamikani barqarorlash', w: ['Uyga yuborib parhez tayinlash', 'Faqat og‘riq qoldiruvchi berish', 'Katta miqdorda ovqat berish'], e: 'Gipovolemik shokning oldini olish uchun avval gemodinamika barqarorlashtiriladi.' },
      { q: 'Qon ketish manbasini aniqlash va to‘xtatish usuli qaysi?', a: 'Shoshilinch FEGDS (endoskopik gemostaz)', w: ['Spirometriya', 'Exokardiografiya', 'Bosh miya KT'], e: 'Endoskopiya manbani ko‘rsatadi va to‘xtatish imkonini beradi.' },
    ],
  },
]
