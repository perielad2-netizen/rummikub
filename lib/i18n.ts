export type Lang = "he" | "en";

export const LANG_STORAGE_KEY = "tileclub_lang";

const en = {
  brand: "Tile Club",
  playFullscreen: "Play fullscreen",
  restoreFullscreen: "Tap to hide the browser bar",
  gateBlurb: "Play fullscreen in landscape, like the table is in your hands.",
  rotateTitle: "Turn your device sideways",
  rotateBlurb: "Tile Club plays in landscape.",
  lockLandscape: "Lock landscape",
  settingTable: "Setting the table…",
  welcomeTitle: "Welcome to Tile Club",
  welcomeBlurb: "Choose the name friends will see. You start with 100 coins.",
  displayName: "Display name",
  yourName: "Your name",
  enterClub: "Enter the club",
  muteSounds: "Mute sounds",
  unmuteSounds: "Unmute sounds",
  fullscreen: "Fullscreen",
  waiting: "Waiting",
  openSeat: "Open",
  host: "Host",
  ready: "Ready",
  start: "Start",
  addGuest: "Add guest",
  chat: "Chat",
  invite: "Invite",
  leave: "Leave",
  waitHint: "Guests fill empty seats after a short wait. Coins are taken when the game starts.",
  close: "Close",
  inviteFriends: "Invite friends",
  you: "You",
  gameOver: "Game over",
  yourTurn: "Your turn",
  isThinking: "{name} is thinking…",
  isPlaying: "{name} is playing",
  player: "Player",
  pool: "Pool",
  pot: "Pot",
  dragTiles: "Drag tiles onto the felt to build a set",
  waitingTable: "Waiting for the table…",
  undo: "Undo",
  draw: "Draw",
  play: "Play",
  emotes: "Emotes",
  menu: "Menu",
  sortNumbers: "Sort by color for runs",
  sortColors: "Sort by number for groups",
  emotesChat: "Emotes & chat",
  codePot: "Code {code} · Pot {pot} coins",
  soundsOn: "Sounds on",
  soundsOff: "Sounds off",
  rules: "Rules",
  newSet: "New set from selection",
  returnSelection: "Return selection",
  leaveTable: "Leave table",
  leaveConfirm: "Leave this game? Your entry stays in the pot.",
  pullUpChair: "Pull up a chair",
  lobbyBlurb: "Open a table, sit with friends, and play the tiles. A default seat costs 20 coins.",
  quickPlay: "Quick play",
  createRoom: "Create room",
  winsGames: "{wins} wins · {games} games",
  coinsWins: "{coins} coins · {wins} wins",
  howToPlay: "How to play",
  invites: "Invites",
  invitedYou: "{name} invited you",
  coinsWord: "coins",
  join: "Join",
  waitingRooms: "Waiting rooms",
  openCount: "{count} open",
  noTablesWaiting: "No tables are waiting. Create one and friends can join.",
  hostedBy: "Hosted by {name} · {code}",
  rooms: "Rooms",
  joinWithCode: "Join with a code",
  joinTable: "Join table",
  friends: "Friends",
  findPlayer: "Find a player",
  namePlaceholder: "Name",
  search: "Search",
  add: "Add",
  requests: "Requests",
  accept: "Accept",
  decline: "Decline",
  yourFriends: "Your friends",
  noFriends: "No friends yet. Search by name to send a request.",
  remove: "Remove",
  waitingFor: "Waiting for {name}",
  profile: "Profile",
  addPhoto: "Add a photo",
  portraits: "Portraits",
  settings: "Settings",
  language: "Language",
  hebrew: "עברית",
  english: "English",
  profileHint: "Signed-in players keep this profile. On this preview, the table remembers this browser.",
  tableName: "Table name",
  fridayTiles: "Friday tiles",
  players: "Players",
  playersCount: "{count} players",
  coinsToEnter: "Coins to enter",
  openTable: "Open table",
  basicRules: "Basic rules",
  rules1: "Each player starts with 14 tiles. A set is a run of three or more in one color, or a group of three or four of the same number in different colors.",
  rules2: "Your first meld must total at least 30 and uses only your own tiles. After that you may rearrange the table, as long as every set stays valid and you play at least one tile.",
  rules3: "If you cannot play, draw a tile. Empty your rack to win. If the pool is empty and everyone passes, the lowest rack wins.",
  rules4: "The pot is every seat's entry. Four players: winner 75%, second 25%. Three players: winner 90%, second 10%. Two players: winner takes all.",
  tableResults: "Table results",
  backToClub: "Back to the club",
  writeLine: "Write a short line",
  send: "Send",
  navPlay: "Play",
  navRooms: "Rooms",
  navFriends: "Friends",
  navMe: "Me",
  melded: "Melded",
  notMelded: "Not melded yet",
  tilesCount: "{count} tiles",
  reachTable: "Could not reach the table.",
  tableTilesStay: "Table tiles stay on the table. Move them into another set.",
  defaultTableName: "{name}'s table",
  phraseGoodLuck: "Good luck!",
  phraseNiceMeld: "Nice meld!",
  phraseYourTurn: "Your turn",
  phraseWellPlayed: "Well played",
  phraseOneMoment: "One moment",
  phraseThanks: "Thanks!",
  phraseHmm: "Hmm",
  phraseAlright: "Alright…",
} as const;

type Dict = { [K in keyof typeof en]: string };

const he: Dict = {
  brand: "Tile Club",
  playFullscreen: "שחק במסך מלא",
  restoreFullscreen: "לחצו להסתרת שורת הדפדפן",
  gateBlurb: "שחקו במסך מלא לרוחב, כאילו השולחן בידיים שלכם.",
  rotateTitle: "סובבו את המכשיר לרוחב",
  rotateBlurb: "Tile Club מיועד למשחק במצב לרוחב.",
  lockLandscape: "נעילת מצב לרוחב",
  settingTable: "עורכים את השולחן…",
  welcomeTitle: "ברוכים הבאים ל־Tile Club",
  welcomeBlurb: "בחרו את השם שהחברים יראו. מתחילים עם 100 מטבעות.",
  displayName: "שם לתצוגה",
  yourName: "השם שלך",
  enterClub: "כניסה למועדון",
  muteSounds: "השתקת צלילים",
  unmuteSounds: "הפעלת צלילים",
  fullscreen: "מסך מלא",
  waiting: "ממתינים",
  openSeat: "פנוי",
  host: "מארח",
  ready: "מוכן",
  start: "התחל",
  addGuest: "הוסף אורח",
  chat: "צ׳אט",
  invite: "הזמנה",
  leave: "יציאה",
  waitHint: "אורחים ממלאים מקומות פנויים אחרי המתנה קצרה. המטבעות נגבים בתחילת המשחק.",
  close: "סגור",
  inviteFriends: "הזמנת חברים",
  you: "את/ה",
  gameOver: "המשחק נגמר",
  yourTurn: "התור שלך",
  isThinking: "{name} חושב/ת…",
  isPlaying: "{name} משחק/ת",
  player: "שחקן",
  pool: "ערימה",
  pot: "סיר",
  dragTiles: "גררו אריח אל השולחן כדי לבנות סט",
  waitingTable: "ממתינים לשולחן…",
  undo: "בטל",
  draw: "משוך",
  play: "שחק",
  emotes: "אימוג׳ים",
  menu: "תפריט",
  sortNumbers: "מיון לפי צבע לרצפים",
  sortColors: "מיון לפי מספר לקבוצות",
  emotesChat: "אימוג׳ים וצ׳אט",
  codePot: "קוד {code} · סיר {pot} מטבעות",
  soundsOn: "צלילים דולקים",
  soundsOff: "צלילים כבויים",
  rules: "חוקים",
  newSet: "סט חדש מהבחירה",
  returnSelection: "החזרת בחירה",
  leaveTable: "עזיבת השולחן",
  leaveConfirm: "לעזוב את המשחק? דמי הכניסה נשארים בסיר.",
  pullUpChair: "בואו לשבת",
  lobbyBlurb: "פתחו שולחן, שבו עם חברים, ושחקו באריחים. כניסה ברירת מחדל עולה 20 מטבעות.",
  quickPlay: "משחק מהיר",
  createRoom: "יצירת חדר",
  winsGames: "{wins} ניצחונות · {games} משחקים",
  coinsWins: "{coins} מטבעות · {wins} ניצחונות",
  howToPlay: "איך משחקים",
  invites: "הזמנות",
  invitedYou: "{name} הזמין/ה אותך",
  coinsWord: "מטבעות",
  join: "הצטרף",
  waitingRooms: "חדרים ממתינים",
  openCount: "{count} פתוחים",
  noTablesWaiting: "אין שולחנות ממתינים. צרו אחד והחברים יוכלו להצטרף.",
  hostedBy: "מארח: {name} · {code}",
  rooms: "חדרים",
  joinWithCode: "הצטרפות עם קוד",
  joinTable: "הצטרפות לשולחן",
  friends: "חברים",
  findPlayer: "חיפוש שחקן",
  namePlaceholder: "שם",
  search: "חיפוש",
  add: "הוסף",
  requests: "בקשות",
  accept: "אישור",
  decline: "דחייה",
  yourFriends: "החברים שלך",
  noFriends: "עדיין אין חברים. חפשו לפי שם כדי לשלוח בקשה.",
  remove: "הסרה",
  waitingFor: "ממתינים ל־{name}",
  profile: "פרופיל",
  addPhoto: "הוספת תמונה",
  portraits: "דיוקנאות",
  settings: "הגדרות",
  language: "שפה",
  hebrew: "עברית",
  english: "English",
  profileHint: "שחקנים מחוברים שומרים את הפרופיל. בתצוגה המקדימה השולחן זוכר את הדפדפן הזה.",
  tableName: "שם השולחן",
  fridayTiles: "אריחים בשישי",
  players: "שחקנים",
  playersCount: "{count} שחקנים",
  coinsToEnter: "מטבעות לכניסה",
  openTable: "פתיחת שולחן",
  basicRules: "חוקים בסיסיים",
  rules1: "כל שחקן מתחיל עם 14 אריחים. סט הוא רצף של שלושה או יותר באותו צבע, או קבוצה של שלושה או ארבעה באותו מספר בצבעים שונים.",
  rules2: "היציאה הראשונה חייבת להגיע ל־30 לפחות ורק מאריחים שלכם. אחר כך אפשר לסדר מחדש את השולחן, כל עוד כל סט תקין ושחקתם לפחות אריח אחד.",
  rules3: "אם אי אפשר לשחק — מושכים אריח. מי שמרוקן את המסילה מנצח. אם הקופה ריקה וכולם מוותרים, המסילה הנמוכה ביותר מנצחת.",
  rules4: "הסיר הוא סכום הכניסות. ארבעה שחקנים: מקום ראשון 75%, שני 25%. שלושה: ראשון 90%, שני 10%. שניים: המנצח לוקח הכול.",
  tableResults: "תוצאות השולחן",
  backToClub: "חזרה למועדון",
  writeLine: "כתבו משפט קצר",
  send: "שליחה",
  navPlay: "משחק",
  navRooms: "חדרים",
  navFriends: "חברים",
  navMe: "אני",
  melded: "יצא",
  notMelded: "עדיין לא יצא",
  tilesCount: "{count} אריחים",
  reachTable: "לא ניתן להגיע לשולחן.",
  tableTilesStay: "אריחי השולחן נשארים על השולחן. העבירו אותם לסט אחר.",
  defaultTableName: "השולחן של {name}",
  phraseGoodLuck: "בהצלחה!",
  phraseNiceMeld: "יציאה יפה!",
  phraseYourTurn: "התור שלך",
  phraseWellPlayed: "יפה שיחקת",
  phraseOneMoment: "רגע אחד",
  phraseThanks: "תודה!",
  phraseHmm: "הממ",
  phraseAlright: "בסדר…",
};

const catalogs: Record<Lang, Dict> = { en, he };

export type MessageKey = keyof typeof en;

const ERROR_MAP: Record<string, MessageKey | string> = {
  "Could not reach the table.": "reachTable",
  "Table tiles stay on the table. Move them into another set.": "tableTilesStay",
  "Leave your current table first.": "he:עזבו קודם את השולחן הנוכחי.",
  "You need more coins to open this table.": "he:צריך יותר מטבעות כדי לפתוח את השולחן.",
  "That table is no longer open.": "he:השולחן הזה כבר לא פתוח.",
  "That table is full.": "he:השולחן מלא.",
  "You need more coins to sit here.": "he:צריך יותר מטבעות כדי לשבת כאן.",
  "No table uses that code.": "he:אין שולחן עם הקוד הזה.",
  "This table cannot start.": "he:אי אפשר להתחיל את השולחן הזה.",
  "Only the host can start.": "he:רק המארח יכול להתחיל.",
  "Guests can only sit while the table is waiting.": "he:אפשר להושיב אורחים רק בזמן המתנה.",
  "Only the host can seat a table guest.": "he:רק המארח יכול להושיב אורח.",
  "The table is full.": "he:השולחן מלא.",
  "No game is in progress.": "he:אין משחק בתהליך.",
  "The game has ended.": "he:המשחק הסתיים.",
  "It is not your turn.": "he:זה לא התור שלך.",
  "Invalid move.": "he:מהלך לא חוקי.",
  "Join a table to chat.": "he:הצטרפו לשולחן כדי לדבר.",
  "Say something first.": "he:כתבו משהו קודם.",
  "Pick one emote.": "he:בחרו אימוג׳י אחד.",
  "Invite friends while the table is waiting.": "he:הזמינו חברים בזמן שהשולחן ממתין.",
  "You can invite friends only.": "he:אפשר להזמין רק חברים.",
  "You are already at your own table.": "he:אתם כבר בשולחן של עצמכם.",
  "That player was not found.": "he:השחקן לא נמצא.",
  "You are already friends.": "he:אתם כבר חברים.",
  "A request is already waiting.": "he:בקשה כבר ממתינה.",
  "That request is gone.": "he:הבקשה כבר לא קיימת.",
  "Need at least two players to start.": "he:צריך לפחות שני שחקנים כדי להתחיל.",
  "You are not at this table.": "he:אתם לא בשולחן הזה.",
  "Unknown tile.": "he:אריח לא מוכר.",
  "That tile is not on your rack.": "he:האריח הזה לא במסילה שלכם.",
  "Use a name between 2 and 18 characters.": "he:השתמשו בשם בין 2 ל־18 תווים.",
  "Names can use letters, numbers, and spaces.": "he:בשם אפשר להשתמש באותיות, מספרים ורווחים.",
  "Pick one of the portraits.": "he:בחרו אחד מהדיוקנאות.",
  "Use a JPEG, PNG, or WebP photo.": "he:השתמשו בתמונת JPEG, PNG או WebP.",
  "That photo is too large.": "he:התמונה גדולה מדי.",
  "Player missing.": "he:השחקן חסר.",
  "Could not load the table.": "he:לא ניתן לטעון את השולחן.",
  "Could not update the table.": "he:לא ניתן לעדכן את השולחן.",
  "That did not work.": "he:זה לא עבד.",
  "Unknown action.": "he:פעולה לא מוכרת.",
  "Every set on the table must be a run or a group of at least three.":
    "he:כל סט על השולחן חייב להיות רצף או קבוצה של לפחות שלושה.",
  "A tile was used twice.": "he:אריח שימש פעמיים.",
  "Those tiles do not match your rack and the table.": "he:האריחים לא תואמים למסילה ולשולחן.",
  "Play at least one tile from your rack, or draw.": "he:שחקו לפחות אריח אחד מהמסילה, או משכו.",
  "Tiles cannot move from the table onto your rack.": "he:אי אפשר להעביר אריחים מהשולחן למסילה.",
  "Your first meld has to be new sets from your own rack.": "he:היציאה הראשונה חייבת להיות סטים חדשים מהמסילה שלכם.",
  "Leave the table as it is until your first meld is down.": "he:השאירו את השולחן כמו שהוא עד שהיציאה הראשונה תרד.",
  "Your first meld can use only tiles from your rack.": "he:ביציאה הראשונה אפשר להשתמש רק באריחים מהמסילה.",
  "Table tiles have to stay on the table.": "he:אריחי השולחן חייבים להישאר על השולחן.",
};

function translateFirstMeld(message: string): string | null {
  const match = /^First meld must total at least 30\. This one is (\d+)\.$/.exec(message);
  if (!match) return null;
  return `היציאה הראשונה חייבת להגיע ל־30 לפחות. כאן זה ${match[1]}.`;
}

const CHAT_PHRASE_KEYS: Record<string, MessageKey> = {
  "Good luck!": "phraseGoodLuck",
  "Nice meld!": "phraseNiceMeld",
  "Your turn": "phraseYourTurn",
  "Well played": "phraseWellPlayed",
  "One moment": "phraseOneMoment",
  "Thanks!": "phraseThanks",
  Hmm: "phraseHmm",
  "Alright…": "phraseAlright",
  "בהצלחה!": "phraseGoodLuck",
  "יציאה יפה!": "phraseNiceMeld",
  "התור שלך": "phraseYourTurn",
  "יפה שיחקת": "phraseWellPlayed",
  "רגע אחד": "phraseOneMoment",
  "תודה!": "phraseThanks",
  הממ: "phraseHmm",
  "בסדר…": "phraseAlright",
};

export function detectLang(): Lang {
  if (typeof window === "undefined") return "he";
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "he" || saved === "en") return saved;
  } catch {
    // ignore
  }
  const locales = [...(navigator.languages ?? []), navigator.language].filter(Boolean).map((l) => l.toLowerCase());
  if (locales.some((l) => l.startsWith("he") || l.startsWith("iw"))) return "he";
  if (locales.some((l) => l.startsWith("en"))) return "en";
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (tz === "Asia/Jerusalem") return "he";
  } catch {
    // ignore
  }
  return "he";
}

export function saveLang(lang: Lang) {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export function applyDocumentLang(lang: Lang) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
}

export function t(lang: Lang, key: MessageKey, vars?: Record<string, string | number>) {
  let text = catalogs[lang][key] ?? catalogs.en[key] ?? String(key);
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

export function translateError(lang: Lang, message: string) {
  if (lang === "en") return message;
  const firstMeld = translateFirstMeld(message);
  if (firstMeld) return firstMeld;
  const mapped = ERROR_MAP[message];
  if (!mapped) {
    if (message.includes("does not have enough coins")) {
      const name = message.replace(" does not have enough coins.", "");
      return `${name} אין מספיק מטבעות.`;
    }
    return message;
  }
  if (mapped.startsWith("he:")) return mapped.slice(3);
  return t(lang, mapped as MessageKey);
}

export function translateChatBody(lang: Lang, body: string) {
  const key = CHAT_PHRASE_KEYS[body];
  return key ? t(lang, key) : body;
}

export function chatPhrases(lang: Lang) {
  return [
    t(lang, "phraseGoodLuck"),
    t(lang, "phraseNiceMeld"),
    t(lang, "phraseYourTurn"),
    t(lang, "phraseWellPlayed"),
    t(lang, "phraseOneMoment"),
    t(lang, "phraseThanks"),
  ];
}
