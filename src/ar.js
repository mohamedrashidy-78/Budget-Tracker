// All user-facing Arabic text lives here.
export const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export const TYPE_LABELS = { transfer: 'تحويل', bill: 'فاتورة', cash: 'كاش', other: 'أخرى' };

export const ERR = {
  entry: 'بيانات غير صالحة',
  date: 'تاريخ غير صالح',
  type: 'نوع غير صالح',
  amount: 'أدخل مبلغًا أكبر من صفر',
  noCategory: 'اختر فئة',
  unknownCategory: 'فئة غير معروفة',
  splitLine: 'كل جزء في التقسيم يجب أن يكون أكبر من صفر',
  splitSum: 'يجب أن يساوي مجموع الأجزاء المبلغ الإجمالي',
  notBackup: 'هذا ليس ملف نسخة احتياطية للتطبيق',
  badCategories: 'النسخة تحتوي على فئات غير صالحة',
  badSettings: 'النسخة تحتوي على إعدادات غير صالحة',
  badEntries: 'النسخة تحتوي على مصروفات غير صالحة',
  badSalaries: 'النسخة تحتوي على رواتب غير صالحة',
  badJson: 'الملف ليس بصيغة JSON صحيحة',
  saveFailed: 'تعذّر الحفظ على هذا الجهاز',
  categoryInUse: 'هذه الفئة عليها مصروفات. عدّلها أو احذفها أولاً',
};
