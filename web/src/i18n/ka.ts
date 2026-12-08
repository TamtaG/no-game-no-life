import type { TranslationKey } from './en';

/** ქართული ტექსტები. Georgian is the default language. */
export const ka: Record<TranslationKey, string> = {
  'app.name': 'No Game No Life',
  'app.loadError': 'API-სთან კავშირი ვერ დამყარდა. გაშვებულია {url}-ზე?',
  'app.retry': 'ხელახლა ცდა',
  'app.saveError': 'ვერ შევინახე. სცადე ხელახლა.',

  'level.short': 'დონე',
  'level.label': 'დონე {level}',
  'level.toNext': '{xp} XP {next} დონემდე',
  'level.total': 'სულ {xp} XP',

  'week.this': 'ეს კვირა',
  'week.prev': 'წინა კვირა',
  'week.next': 'შემდეგი კვირა',
  'week.today': 'დღეს',
  'week.emptyDay': 'არაფერი დაგეგმილა. თავისუფალი დღეა!',
  'week.earnedOfAvailable': 'ამ კვირაში {earned} / {available} XP',

  'block.tick': 'მონიშნე „{title}“ შესრულებულად',
  'block.untick': 'მოხსენი მონიშვნა „{title}“-ს',

  'quests.title': 'კვირის ქვესტები',
  'quests.empty': 'ჯერ ქვესტი არ გაქვს. აირჩიე 1–3 ბონუს მიზანი ამ კვირისთვის.',
  'quests.placeholder': 'მაგ.: გავაგზავნო 3 განაცხადი',
  'quests.xp': 'XP',
  'quests.add': 'ქვესტის დამატება',
  'quests.xpRange': 'ჯილდო: 1–500 XP',

  'attempts.title': 'გაბედული ცდები',
  'attempts.hint': 'ყოველი ცდა ითვლება, შედეგის მიუხედავად: +{xp} XP.',
  'attempts.placeholder': 'რა სცადე? მაგ.: CV გავაგზავნე Bolt-ში',
  'attempts.add': 'ჩაწერა',
  'attempts.empty': 'ამ კვირაში ჯერ არცერთი ცდა. პირველი ყველაზე რთულია.',
  'attempts.remove': 'წაშლა',

  'levelUp.heading': 'ახალი დონე!',
  'levelUp.level': 'დონე {level}',
  'levelUp.body': 'შენი შრომა ნაყოფს იძლევა. გააგრძელე.',
  'levelUp.continue': 'გაგრძელება',

  'settings.open': 'პარამეტრები',
  'settings.title': 'პარამეტრები',
  'settings.theme': 'თემა',
  'settings.language': 'ენა',
  'settings.close': 'დახურვა',
  'settings.savedOnDevice': 'ინახება ამ მოწყობილობაზე.',
  'theme.aurora': 'Aurora',
  'theme.aurora.hint': 'მუქი მინა, მშვიდი ნათება',
  'theme.lumen': 'Lumen',
  'theme.lumen.hint': 'ღია და ზუსტი',
  'theme.mission': 'Mission',
  'theme.mission.hint': 'მშვიდი სათამაშო HUD',

  'lang.switch': 'English',

  'day.0': 'ორშაბათი', 'day.1': 'სამშაბათი', 'day.2': 'ოთხშაბათი', 'day.3': 'ხუთშაბათი',
  'day.4': 'პარასკევი', 'day.5': 'შაბათი', 'day.6': 'კვირა',
  'dayShort.0': 'ორშ', 'dayShort.1': 'სამ', 'dayShort.2': 'ოთხ', 'dayShort.3': 'ხუთ',
  'dayShort.4': 'პარ', 'dayShort.5': 'შაბ', 'dayShort.6': 'კვი',

  'monthShort.0': 'იან', 'monthShort.1': 'თებ', 'monthShort.2': 'მარ', 'monthShort.3': 'აპრ', 'monthShort.4': 'მაი', 'monthShort.5': 'ივნ',
  'monthShort.6': 'ივლ', 'monthShort.7': 'აგვ', 'monthShort.8': 'სექ', 'monthShort.9': 'ოქტ', 'monthShort.10': 'ნოე', 'monthShort.11': 'დეკ',

  'category.career': 'კარიერა', 'category.sport': 'სპორტი', 'category.work': 'სამსახური', 'category.life': 'ცხოვრება',

  'title.novice': 'ახალბედა', 'title.apprentice': 'შეგირდი', 'title.builder': 'მშენებელი',
  'title.engineer': 'ინჟინერი', 'title.architect': 'არქიტექტორი', 'title.researcher': 'მკვლევარი',
  'title.polymath': 'პოლიმათი',
};
