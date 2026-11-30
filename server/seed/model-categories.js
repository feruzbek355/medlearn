// 3D model kategoriyalari: [nom, ikonka kaliti]. Ilova ham, admin panel ham shu ro'yxatdan foydalanadi.
export const MODEL_CATEGORIES = [
  ['Osteologiya', 'osteology'], ['Miyalogiya', 'myology'],
  ['Yurak-qon tomirlar sistemasi', 'cardiovascular'], ['Nafas olish sistemasi', 'respiratory'],
  ['Ayirish sistemasi', 'urinary'], ['Ovqat hazm qilish sistemasi', 'digestive'],
  ['Endokrin sistemasi', 'endocrine'], ['Reproduktiv sistema', 'reproductive'], ['Nerv sistemasi', 'nervous'],
]
export const MODEL_CATEGORY_NAMES = MODEL_CATEGORIES.map(([name]) => name)
