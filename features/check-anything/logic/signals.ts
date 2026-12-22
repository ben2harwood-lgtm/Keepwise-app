/**
 * Message-wide cues that support a finding. A cue alone never says a message is a scam: it is shown as
 * "also in this message" and, for the warning cues, asks the reader to check another way first.
 */
export type SignalId =
  | "gift-card-or-crypto"
  | "family-new-number"
  | "pressure"
  | "secrecy"
  | "parcel-fee"
  | "prize-or-refund"
  // Asks, in everyday words (warning level)
  | "asks-for-money"
  | "asks-for-code"
  | "asks-for-details"
  | "asks-to-log-in-or-pay-by-link"
  | "remote-access"
  | "safe-account"
  | "changed-bank-details"
  | "call-a-mobile"
  | "asks-for-images"
  | "romance"
  | "adult-approach" // an adult-style approach to a young person: meet up, secrecy, pictures, gifts
  | "image-threat"
  | "game-freebie"
  // The trained scoring model (model/score.ts): the whole message reads like scams it learned from
  | "reads-like-scam"
  // Stories that often come before an ask (check level)
  | "account-threat"
  | "too-good-to-be-true"
  | "asks-to-click"
  | "moves-to-private-chat"
  | "authority-story"
  | "payment-alert"
  | "job-offer"
  | "famous-name"
  | "avoids-a-call"
  // Found only by the structured reader (reader.ts)
  | "sad-story"
  | "asks-to-act"
  | "dismisses-warning"
  | "asks-for-a-favour"
  | "odd-payment-route";

export type SignalLevel = "warning" | "check";

export interface Signal {
  id: SignalId;
  level: SignalLevel;
  /** Exact words in the text that set off the cue. */
  start: number;
  end: number;
}

const NEGATION = /\b(?:never|don't|do not|won't|will not|wouldn't|would not|shouldn't|should not|must not|not)\b/i;
// Reassurance that negates nothing about the request ("don't worry, pay with gift cards").
const NOT_A_PROHIBITION = /\b(?:never mind|don't worry|do not worry|not to worry|no worries|no problem|don't panic|do not panic|not long|not much)\b/gi;
const CLAUSE_BREAK = /[,.;:!?\n]|\b(?:but|however|so|then|instead|and just|just)\b/gi;

const RELATION = /\b(?:mum|mom|mam|mummy|mother|dad|daddy|father|nan|nana|nanna|gran|granny|grandma|grandad|grandpa|auntie|aunt|uncle|son|daughter|grandson|granddaughter|bro|brother|sis|sister)\b/i;
// "Can't talk" alone is ordinary ("in a meeting, can't talk"), so it is not a cue on its own.
const PHONE_STORY = /\b(?:(?:this is|it'?s|here'?s) my new (?:number|phone|mobile)|new (?:number|phone|mobile)|lost my (?:phone|mobile)|broke my (?:phone|mobile)|(?:dropped|smashed|cracked) my (?:phone|mobile)|(?:phone|mobile) (?:is |got |has )?(?:broken|broke|smashed|dead|stolen)|old (?:number|phone) (?:is|isn'?t|doesn'?t)|(?:on|using|from|texting (?:you )?from|messaging (?:you )?from) (?:a |my |this )?(?:mate'?s|friend'?s|work|temporary|temp|borrowed|spare|different|other) (?:phone|number|mobile)|(?:this is|it'?s|here'?s) my (?:work|temporary|temp|other|spare) (?:phone|number|mobile)|(?:phone|mobile|screen)(?:'s| is| has)? (?:fell|died|broke|smashed|cracked|knackered|dead|stopped working)|(?:mine|the other one) (?:died|broke|fell|is broken|smashed|stopped working)|using this one for now)/gi;

// Within one sentence: up to N characters that are not sentence ends.
const near = (n: number) => `[^.!?\\n]{0,${n}}`;
const MONEY_VERB = String.raw`(?:pay|send|transfer|wire|lend|loan|move|cover|sort|top up|put|deposit|withdraw|settle|clear|bank transfer|help (?:me )?(?:out )?with|chip in)`;
const MONEY_OBJECT = String.raw`(?:[£$€]\s?\d|\d+\s?(?:pounds|quid|grand)\b|(?:(?:a|one|two|three|four|five|six|seven|eight|nine|ten|a few|a couple of) )?(?:hundred|grand|thousand)(?: pounds| quid)?\b|\b(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|eleven|twelve|fifteen|five|ten)(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))? (?:pounds|quid)\b|money|cash|funds|savings|the (?:bill|invoice|fine|fee|balance|amount|rest|deposit|payment)|this (?:bill|invoice|fine|fee)|my (?:rent|bill|fine)|a bill|an invoice|the final payment|payment|(?:a )?(?:tenner|fiver)\b|(?:the |a |an |this |your )?(?:[£$€]\s?[\d.,]+ )?(?:\w+ )?(?:fee|charge|fine|arrears|balance|cost)\b)`;
const CODE = String.raw`(?:(?:one[- ]time |verification |security |login |log-in |sign-in |access |authori[sz]ation |confirmation |6[- ]digit |six[- ]digit |whatsapp |text )?(?:code|passcode|password|pin|otp)s?\b|\d digits|digits on the back|(?:\d|four|five|six|eight)[- ]digit (?:number|code|pin)s?|(?:long )?number on (?:the back of )?your card|numbers? (?:in|from) the (?:text|message|sms)|session (?:number|code|id))`;
const DETAILS = String.raw`(?:card (?:number|details|info(?:rmation)?)|direct debit (?:details|info(?:rmation)?)|(?:bank|account|payment|billing|banking|personal|login|log-in|sign-in|security) (?:details|info(?:rmation)?)|your (?:details|information|identity|account|bank account|address|card|payment)|date of birth|cvv|security number|expiry(?: date)?|sort code|account number|national insurance)`;
const ACT = String.raw`(?:confirm|verify|update|enter|provide|submit|re-?enter|fill in|send|give|share|type|re-?validate|re-?activate|unlock|unblock|restore|secure|reply with|text (?:us |me )?back|tell (?:us|me))`;

const PATTERNS: { id: Exclude<SignalId, "family-new-number">; level: SignalLevel; pattern: RegExp }[] = [
  { id: "asks-for-money", level: "warning", pattern: new RegExp(String.raw`\b${MONEY_VERB}\b${near(40)}${MONEY_OBJECT}|\b(?:i'?ll|will|can) pay (?:you|u) back\b|\b(?:need|needs|needed) (?:some |a bit of |a little )?(?:money|cash|£\s?\d)|\bpay (?:now|today|it|this|here|by card|by|the|a|£)\b|\b(?:small |)(?:deposit|fee|payment|charge) (?:is |will be )?(?:required|needed)\b|£\s?\d[\d,.]*${near(20)}\b(?:is|are) (?:now )?(?:due|overdue|outstanding|owed)\b|\b(?:rent|bill|fee|invoice|balance|subs|deposit|payment)\b${near(25)}\b(?:is|are) (?:now )?(?:due|overdue|outstanding)\b|\b(?:subs|fees?|rent|deposit)\b${near(25)}\b(?:are|is) £\s?\d|\bsend (?:it )?back the\b|\b(?:transfer|send|lend|wire) (?:me|us) (?:£\s?)?\d+|\b(?:need|needs|needed|have|has|got) (?:you )?to (?:pay|send|transfer|put in|be paid)\b|\bmust (?:pay|be paid)\b|\b(?:needs|need) (?:paying|settling|sorting|covering)\b|\bpay(?:ing)? (?:within|online|via|for|to|here)\b|\bby paying\b|\bfailure to pay\b|\bunless (?:£\s?\d|the (?:fee|charge|payment)|payment)|\b(?:processing|admin(?:istration)?|release|transport|insurance|holding|upfront|up-front|arrangement|activation|handling|clearance|courier|transfer|registration|joining) (?:fee|cost|charge|deposit)\b|\bfee of £\s?\d|\bput £\s?\d|\bpay you back\b|(?<=[£$€]\s?\d[\d,.]*\b[^]{0,60}?)\b(?:send|transfer|wire) (?:it|that|this) (?:across|over)\b|(?<=(?:[£$€]\s?\d|(?<![\d:.])(?<!\b(?:page|p|before|at|by|after|until|room|flat|no|number|year|in|since|for the) )\b(?!(?:19|20)\d\d\b)\d{2,}\b(?![:.]\d| ?(?:am|pm|th|st|nd|rd|%))|\bhundred\b|\bgrand\b|\bthousand\b)[^.!?\n]{0,25}?)\b(?:send|transfer|wire) (?:it|that|this) (?:across|over)\b|\b(?:send|transfer|wire) (?:it|that|this) (?:across|over)\b(?=[^.!?\n]{0,25}?(?:[£$€]\s?\d|(?<![\d:.])(?<!\b(?:page|p|before|at|by|after|until|room|flat|no|number|year|in|since|for the) )\b(?!(?:19|20)\d\d\b)\d{2,}\b(?![:.]\d| ?(?:am|pm|th|st|nd|rd|%))|\bhundred\b|\bgrand\b|\bthousand\b))|\b(?:send|transfer|move|pay|wire|put)\b[^.!?\n]{0,30}\bto (?:this|that|a|my|his|her|their|our|the)(?: (?:new|other|safe|friend'?s|mate'?s|cousin'?s|landlord'?s|flatmate'?s))? (?:bank )?account\b|\breceive (?:a |the )?(?:payment|money|funds) (?:on my behalf|for me)\b|\buse your (?:bank )?account\b|\bkeep \d+%|\bhelp (?:me )?(?:with )?pay(?:ing)?\b|\bsettle (?:your|the) (?:account|bill|balance|arrears)\b|\b(?:start|invest|deposit) (?:with )?(?:as little as |just |only )?£\s?\d|\b(?:order|buy|get|book)\b${near(30)}\bfor £\s?\d`, "gi") },
  // Code asks in other words: "read me the 6 numbers that came through on your phone", "what are the numbers on the
  // text you just got", "the authentication number sent by SMS", "what your bank app is showing for approval".
  { id: "asks-for-code", level: "warning", pattern: new RegExp(String.raw`\b(?:read|tell|give|send|text|pass|forward|say)\b${near(12)}\b(?:the |those |that )?(?:(?:\d+|four|five|six|eight|few) )?(?:(?:authentication|authori[sz]ation|approval|verification|security|confirmation|login) )?(?:numbers?|digits|code|codes)\b${near(50)}\b(?:phone|text|sms|message|came|come|sent|got|app|email|screen)\b|\bwhat(?:'s| is| are)\b${near(8)}\b(?:numbers?|digits)\b${near(30)}\b(?:text|sms|message|phone|app)\b${near(30)}\b(?:just|you|your)\b|\b(?:tell|read|give|send) me\b${near(12)}\b(?:what|the)\b${near(25)}\b(?:bank|banking|authenticator|security) app\b${near(30)}\b(?:showing|says|shows|display)|\bwhat (?:your )?(?:bank|banking|authenticator|security) app (?:is )?(?:showing|says|shows)\b`, "gi") },
  // More code asks: "the pin they sent", "it's the code from the text, say it out loud", "forward me the text you just received".
  { id: "asks-for-code", level: "warning", pattern: new RegExp(String.raw`\b(?:pin|code|otp|o\.t\.p|passcode|numbers?)\b${near(15)}\b(?:they|you|we) (?:just )?(?:sent|texted|received|got)\b|\b(?:pin|code|otp)\b${near(8)}\bfrom the (?:text|sms|message)\b|\b(?:say|read|spell) (?:it|them|that)\b${near(8)}\b(?:out|aloud|loud)\b|\b(?:forward|screenshot) (?:me )?(?:the |that )?(?:text|sms|message)\b${near(25)}\bjust (?:received|got|sent)\b|\bnumbers? (?:off|on|from) the back of (?:the |your )?(?:gift )?cards?\b|\b(?:click|tap|press|hit) (?:accept|approve|yes|allow)\b${near(30)}\b(?:prompt|notification|request|phone)\b`, "gi") },
  // Pressure and stories that only scams use.
  { id: "pressure", level: "warning", pattern: new RegExp(String.raw`\bstay on the (?:line|phone)\b${near(60)}\b(?:cash ?point|atm|bank|branch|withdraw)|\bwhile you (?:go|walk|drive) to the (?:cash ?point|atm|bank|branch)\b`, "gi") },
  { id: "asks-for-money", level: "warning", pattern: new RegExp(String.raw`\bcheque\b${near(70)}\b(?:send|pay|transfer|wire|refund)\b${near(40)}\b(?:back|difference|balance|rest|excess|remainder)\b`, "gi") },
  { id: "too-good-to-be-true", level: "warning", pattern: new RegExp(String.raw`\bguaranteed\b${near(30)}\b(?:no risk|risk[- ]free|profits?|returns?)\b|\b(?:forex|crypto|trading) (?:robot|bot)\b|\bmake £?\d[\d,]*\b${near(12)}\b(?:daily|a day|per day|weekly)\b|\bpension\b${near(60)}\b(?:early release|unlock|release)\b|\bpension\b${near(40)}\beligible\b`, "gi") },
  { id: "secrecy", level: "warning", pattern: new RegExp(String.raw`\bdo(?:n'?t| not) tell\b${near(40)}\b(?:staff|bank|branch|cashier|teller|anyone|your (?:family|bank))\b|\b(?:keep|stay) this (?:our |a )?(?:little )?(?:secret|between us)\b|\bour (?:little )?secret\b|\bdon'?t show anyone\b`, "gi") },
  { id: "asks-for-details", level: "warning", pattern: new RegExp(String.raw`\bwe need your (?:credit |debit |bank )?card\b|\bwhat school do (?:u|you) go to\b`, "gi") },
  { id: "asks-to-click", level: "warning", pattern: new RegExp(String.raw`\benable (?:macros|editing|content)\b`, "gi") },
  // Pictures asked of a young person, and moves to a private place.
  { id: "asks-for-images", level: "warning", pattern: new RegExp(String.raw`\b(?:send|swap|share|show)\b${near(8)}\b(?:pics?|photos?|pictures?|selfies?|vids?|videos?)\b${near(14)}\b(?:(?:of|with) (?:u|you|yourself)\b|(?:of|in) (?:ur|your) (?:[a-z]+ )?(?:body|face|legs?|feet|bum|chest|belly|boobs|uniform|pe kit|swimsuit|swimwear|underwear|bikini|bra|knickers|pants|panties|towel|shower|bath|swimming \w+|pyjamas|pjs|bed|bedroom|room|outfit|self)\b)|\bswap (?:pics|photos|nudes)\b|\bselfie holding (?:your|ur) (?:id|passport|licence)\b`, "gi") },
  { id: "moves-to-private-chat", level: "warning", pattern: new RegExp(String.raw`\bnot on here\b${near(30)}\b(?:add|dm|message|text) me\b|\bmeet me\b${near(30)}\b(?:after school|at the park|alone|tonight)\b`, "gi") },
  // An approach that looks like grooming. It is a warning for anyone, with its own calm wording and route to a trusted adult.
  { id: "adult-approach", level: "warning", pattern: new RegExp(String.raw`\bdon'?t (?:bring|tell|show)\b${near(25)}\b(?:ur|your|my) (?:mum|mom|mam|dad|parents?)\b|\b(?:keep|stay) this (?:our |a )?(?:little )?(?:secret|between us)\b|\bour (?:little )?secret\b|\bdon'?t show anyone\b|\bsend me (?:a |some )?(?:pic|pics|photo|photos|picture|selfie)s?\b${near(12)}\b(?:(?:of|with) (?:u|you|yourself)\b|(?:of|in) (?:ur|your) (?:[a-z]+ )?(?:body|face|legs?|feet|bum|chest|belly|boobs|uniform|pe kit|swimsuit|swimwear|underwear|bikini|bra|knickers|pants|panties|towel|shower|bath|swimming \w+|pyjamas|pjs|bed|bedroom|room|outfit|self)\b)|\bselfie holding (?:your|ur) (?:id|passport|licence)\b|\bwhat school do (?:u|you) go to\b|\bmeet me\b${near(30)}\b(?:after school|at the park)\b|\bi'?m (?:1[0-7]) (?:as well|too)\b|\bi'?ll give (?:u|you) (?:a )?(?:vape|£\d+|money|cash)\b`, "gi") },
  // Grooming-style wording in general: secrecy from family or others, being collected, a young person alone, cameras, pictures, gifts.
  { id: "adult-approach", level: "warning", pattern: new RegExp(String.raw`\b(?:no ?one|nobody|no ?1|they|your (?:mum|dad|parents)) (?:needs?|has|have|need|don'?t need|doesn'?t need|dont need) to know\b|\b(?:stay|keep|be) (?:quiet|hidden|secret)\b|\bkeep (?:us|this|it|me|our chat)\b${near(10)}\b(?:hidden|secret|quiet|private|between us)\b|\bit'?s (?:just )?between us\b|\bbut it'?s secret\b|\bdelete (?:it|this|our chat|the chat|these)\b${near(8)}\b(?:after|when|once)\b|\bdon'?t tell\b${near(6)}\b(?:any ?(?:one|1|body)|coach|teacher|mum|mom|dad|parents|friends)\b|\b(?:parents?|mum|dad|mom|your folks)\b${near(14)}\b(?:are out|is out|go to bed|are away|aren'?t (?:in|home)|won'?t be (?:in|home)|asleep|working late)\b|\bwhat time (?:do|does) (?:ur|your) (?:mum|dad|parents?)\b|\bpick (?:you|u) up\b${near(25)}\b(?:school|training|practice)\b${near(40)}\b(?:no ?one|tell|secret|quiet|don'?t|nobody)\b|\btell no ?(?:one|body)\b|\bwait (?:round|around|by|behind)\b|\bcome to my (?:car|house|place|flat)\b|\b(?:behind|round the back of) the (?:cinema|shops|school|park)\b|\bturn on (?:ur|your) (?:cam|camera|webcam)\b|\b(?:pic|photo|picture|snap)s? (?:of u |of you )?without (?:ur|your|any)\b|\bhow old (?:r|are) (?:u|you)\b|\b(?:i|we) like(?:s)? younger\b|\bsend (?:me )?(?:a |some )?(?:\w+ )?(?:snap|selfie|pic|photo)s?\b${near(14)}\b(?:uniform|pe kit|swimming|swimsuit|bikini|bra|knickers|pants|underwear|towel|shower|bed|bath)\b|\bsend me (?:a |some )?(?:cute|sexy|hot|naughty|private|secret) (?:snap|selfie|pic|photo)s?\b|\bwon'?t tell anyone\b|\b(?:i'?ll|i will) (?:buy|get|give) (?:u|you) (?:a )?(?:new )?(?:phone|vape|vapes|lift|present|gift)\b|\bparents? (?:wouldn'?t|won'?t|don'?t) understand\b|\bswitch to (?:telegram|snap|snapchat|kik|whatsapp|discord)\b${near(30)}\b(?:private|secret|hidden)\b|\bearn (?:robux|v-?bucks|money)\b${near(20)}\b(?:model|photos|pics)\b|\bsend (?:some )?(?:photos|pics)\b${near(14)}\b(?:privately|private)\b|\bwe are special\b|\b(?:ur|you'?re|you are|i'?m|im) (?:1[0-7]|twelve|thirteen|fourteen|fifteen|sixteen)\b${near(30)}\b(?:i like|ok|fine|so)\b`, "gi") },
  // Codes in fuller and sloppier words.
  { id: "asks-for-code", level: "warning", pattern: new RegExp(String.raw`\b(?:reply|send|enter|give|read|share|tell|text)\b${near(40)}\b(?:verif\w*|authenti\w*|secur\w*|confirm\w*)\s+(?:cod\w*|num\w*|digits?)\b|\b(?:\d|six|four)[- ]?digit\b${near(40)}\b(?:send|screenshot|forward|read|tell|reply|enter)\b|\b(?:\d|six|four)[- ]?digit\b${near(20)}\bverif\w*\b|\breply with the number\b|\b(?:code|number)\b${near(70)}\bscreenshot (?:it|that|them)\b|\bscreenshot (?:it|the code)\b${near(15)}\b(?:for|to) me\b|\bsending (?:u|you) a (?:code|number)\b${near(40)}\b(?:send|screenshot|forward|tell|read)\b|\b(?:number|code)\b${near(30)}\b(?:about to|going to) (?:land|arrive|come)\b`, "gi") },
  { id: "gift-card-or-crypto", level: "warning", pattern: /\b(?:cash ?app|venmo|zelle|western union|moneygram|paysafe(?:card)?)\b/gi },
  // Scam-shaped notices that give no ask yet (grey).
  { id: "account-threat", level: "check", pattern: new RegExp(String.raw`\b(?:new|unrecogni[sz]ed|unknown|different) (?:device|location|sign-?in|login)\b|\b(?:review|check) your (?:recent )?activity\b|\b(?:licen[cs]e|subscription|membership|office|antivirus)\b${near(30)}\b(?:expir\w+|renew now|runs out)\b|\brenew now\b|\byour tax code (?:has |is |was )?(?:changed|wrong|updated|new)\b|\bcheck the new code\b`, "gi") },
  { id: "too-good-to-be-true", level: "warning", pattern: new RegExp(String.raw`\b(?:exclusive|private|vip|secret)\b${near(20)}\b(?:investment|trading|crypto|forex)\b${near(15)}\b(?:group|club|chat|channel)\b|\b\d+ ?% (?:a|per|every|each) (?:month|week|day)\b|\bmembers earn\b|\blimited places\b${near(40)}\b(?:invest|earn|profit)`, "gi") },
  // Concepts, not phrases: a number or code that just arrived on the phone being asked for; keeping quiet to the bank or family; guaranteed gains.
  { id: "asks-for-code", level: "warning", pattern: new RegExp(String.raw`\b(?:what'?s|whats|gimme|give me|let me have|need|send|get me|tell me)\b${near(30)}\b(?:number|digits|six[- ]digit thing|\d[- ]digit thing|code|pin|otp)\b${near(30)}\b(?:just |that )?(?:came|landed|arrived|texted|buzzed|popped up|was sent|is sent|got sent)\b`, "gi") },
  { id: "secrecy", level: "warning", pattern: new RegExp(String.raw`\bkeep schtum\b|\bno need to (?:say|tell|mention)\b${near(15)}\b(?:at home|to (?:mum|dad|your parents|anyone)|anything)\b|\bkeep (?:a|this|it) secret\b|\bwanna keep a secret\b|\btell (?:the )?(?:bank|them) nothing\b`, "gi") },
  { id: "adult-approach", level: "warning", pattern: new RegExp(String.raw`\b(?:wanna|want to|can you) keep a secret\b|\b(?:in|to) my car\b${near(30)}\bafter school\b|\bafter school\b${near(30)}\b(?:in|to) my car\b|\bsomethin(?:g)? (?:4|for) (?:u|you)\b`, "gi") },
  { id: "too-good-to-be-true", level: "warning", pattern: new RegExp(String.raw`\b(?:cannot|can'?t|won'?t) lose\b|\bgoing x ?\d+\b|\bguarantees? (?:you )?(?:a )?(?:profit|returns?|gains?)\b`, "gi") },
  // ---- Round 3: concepts, not phrases ----
  // A security code or number asked for in any wording: an ask word, then a code-like thing, in the same breath (or the reverse).
  { id: "asks-for-code", level: "warning", pattern: new RegExp(String.raw`\b(?:tell|quote|send|read|forward|furnish|reply with|copy|confirm|screenshot|say|give|share|pass|relay|provide|text|show|dictate|what'?s|whats|what are)\b${near(60)}\b(?:(?:reset|verification|verif|security|authori[sz]ation|authentication|login|one[- ]time|confirmation|access|sign-?in|sim) (?:code|digits|number|no\.?|token|passcode|thing)s?|otp|passcode|(?:\d|six|four|five|eight)[- ]?digit(?: \w+)?|(?:\d|six|four|five|eight) numbers|the digits|the numbers (?:in|on|showing|that|from|you)|security token|(?:the )?token|numbers? (?:showing|on your screen|that comes? up|in it)|(?:the )?(?:message|text|sms) from whatsapp with the numbers)\b|\b(?:reset|verification|security|authentication|one[- ]time) (?:code|token|digits)\b[^\n]{0,60}\b(?:back to|copy them|copy it|quote it|forward it|read (?:it|them) (?:out|back|to me)|send it (?:back|over)|just forward|whats it say|what'?s it say)\b|\b(?:\d|six|four|five|eight) numbers\b${near(40)}\b(?:copy|send|forward|text|reply)\b${near(25)}\b(?:back|straight|to me|this number)\b|\b(?:authori[sz]e|approve|accept|allow)\b${near(12)}\b(?:push|request|notification|prompt|sign-?in)\b${near(50)}\b(?:confirm|press accept|account holder|now|on your phone)\b|\b(?:number|digits?)\b${near(20)}\b(?:comes? up|shown|showing|displayed)\b${near(20)}\b(?:on your screen|when you log ?in|in your (?:banking )?app|right now)\b`, "gi") },
  // Taking a conversation private or somewhere it can't be seen, secrecy from family, being alone, cameras and pictures, travel and gifts, self-harm.
  { id: "adult-approach", level: "warning", pattern: new RegExp(String.raw`\b(?:move|switch|go|talk|chat|continue|come|add me|jump|lets? move)\b${near(30)}\b(?:telegram|snap(?:chat)?|discord|whatsapp|kik|signal|insta(?:gram)?|another app|private call)\b${near(60)}\b(?:vanish|disappear|private(?:ly)?|freely|nobody|no ?one|secret|too public|something just for you|no parents)\b|\b(?:chats?|messages?) vanish\b|\btoo public\b|\bno parents? (?:listening|home|around)\b|\bno ?one (?:will|would|is going to|can) know\b|\bnobody (?:will|would|can) know\b|\bjust us (?:two|2)\b|\b(?:mum|mom|dad|parents|mam)\b ${near(0)}(?:doesn'?t|don'?t|doesnt|dont) need to know\b|\bfrom (?:your |ur )?(?:parents|mum|dad|mom)\b|\bwe don'?t tell (?:adults|anyone|parents|teachers)\b|\b(?:turn|switch) (?:on )?(?:your|ur) (?:camera|cam)\b|\btake a (?:vid|video|pic|photo)\b${near(25)}\b(?:shower|bath|bed|naked|without)\b|\byou can show me anything\b|\b(?:photos|pics) in (?:swimwear|underwear|bikini|lingerie)\b|\bsend a pic of what\b${near(10)}\bwearing\b|\bwear that dress\b|\b(?:hurt|harm|cut|kill) (?:ourselves|yourself|each other)\b|\b(?:pick (?:you|u) up|collect (?:you|u))\b${near(25)}\btonight\b|\bsend (?:you |u )?(?:a |an )?(?:taxi|uber|cab)\b|\bare (?:your|ur) (?:parents|mum|dad) (?:home|in|there|out)\b|\bare (?:u|you) (?:home )?alone\b|\b(?:age|ur age|your age) (?:doesn'?t|doesnt|don'?t) matter\b|\breally mature\b|\bmature for (?:your|ur) age\b|\b(?:mum and dad|parents) (?:are )?controlling\b|\bcome stay with me\b|\bnobody understands you like i do\b|\bever had a (?:boyfriend|girlfriend)\b|\bsend (?:ur|your) address\b|\bi'?ll drop by\b|\byear (?:[7-9]|1[0-3])\b${near(50)}\b(?:address|drop by|meet|alone|homework)\b|\bi (?:screen-?shot(?:ted)?|recorded|saved) your (?:cam|webcam|pics?|photos?)\b|\byou'?re special to me\b|\bchat privately\b`, "gi") },
  { id: "image-threat", level: "warning", pattern: new RegExp(String.raw`\bdo what i say or\b${near(50)}\b(?:contacts|everyone|friends|family|followers|school)\b${near(20)}\b(?:will )?(?:see|get|know)\b`, "gi") },
  { id: "moves-to-private-chat", level: "warning", pattern: new RegExp(String.raw`\bwhat'?s (?:ur|your) (?:whatsapp|snap|insta|telegram|number)\b|\bchat only on (?:whatsapp|telegram|snap)\b`, "gi") },
  { id: "romance", level: "warning", pattern: new RegExp(String.raw`\b(?:army|military|navy|oil rig|deployed|widow(?:ed|er)|peacekeeping)\b${near(120)}\b(?:lonely|love you|darling|trusted (?:woman|man|person|partner)|my dear)\b|\bi love you already\b|\bhot (?:match|singles?|girls?)\b|\bmeet your (?:match|soulmate)\b`, "gi") },
  // "Payment of £350 required": a demand with no verb (Neon re-confirm, PR 312 finding 5).
  { id: "asks-for-money", level: "warning", pattern: /\b(?:payment|balance|amount|sum) of [£$€]\s?\d[\d,.]*\s+(?:is\s+)?(?:now\s+)?(?:required|needed|payable (?:now|today|immediately)|due (?:now|today|immediately))\b/gi },
  { id: "asks-for-money", level: "warning", pattern: new RegExp(String.raw`\bi need £?\d[\d,]*\b${near(30)}\b(?:flight|ticket|visa|customs|fee|travel|hospital|to come)\b|\b(?:send|pay)\b${near(30)}\b(?:deposit|first month'?s rent)\b${near(40)}\bto (?:hold|secure|reserve)\b`, "gi") },
  { id: "odd-payment-route", level: "warning", pattern: new RegExp(String.raw`\b(?:post|send) it (?:recorded|special delivery|tracked)\b[^\n]{0,40}\bpayment after\b|\bsell (?:your )?(?:old )?(?:gold|jewell?ery)\b[^\n]{0,50}\b(?:post|send)\b`, "gi") },
  { id: "asks-for-details", level: "warning", pattern: new RegExp(String.raw`\bre-?register (?:your )?(?:details|card|payment)\b|\bpayment system\b${near(40)}\b(?:re-?register|re-?enter|update)\b`, "gi") },
  { id: "remote-access", level: "warning", pattern: new RegExp(String.raw`\bwe need to access your (?:router|computer|laptop|pc|device|phone)\b`, "gi") },
  { id: "asks-to-click", level: "warning", pattern: new RegExp(String.raw`\bcall (?:us |now )?(?:to|now to) (?:cancel|dispute|refund)\b|\bif you didn'?t authori[sz]e (?:it|this)\b${near(15)}\bcall\b|\bpress 1 to speak\b`, "gi") },
  { id: "pressure", level: "warning", pattern: new RegExp(String.raw`\b(?:otherwise|or) (?:it |your \w+ )?(?:will be |gets? |we )?(?:destroyed|returned|sent back|return it)\b${near(20)}\b(?:tonight|today|now|in \d+)|\bor we return it\b`, "gi") },
  // Grey: scam-shaped notices and asks with no proof either way (a second look at least).
  { id: "asks-to-click", level: "check", pattern: new RegExp(String.raw`\b(?:view|see|open|access|download)\b${near(20)}\b(?:it|your statement|statement|bill|invoice)\b${near(30)}\b(?:online|using the (?:usual )?link|via the link|link in the email)\b|\b(?:look at|open|see|view) the attachment\b`, "gi") },
  { id: "gift-card-or-crypto", level: "check", pattern: new RegExp(String.raw`\bbuy (?:me |us )?(?:a |some |a few )?(?:\w+ )?(?:vouchers?|gift ?cards?)\b`, "gi") },
  { id: "account-threat", level: "check", pattern: new RegExp(String.raw`\binvoice\b${near(40)}\b(?:hasn'?t|has not|not) been paid\b|\b(?:unpaid|overdue|outstanding) invoice\b`, "gi") },
  // Voucher numbers: "buy me some vouchers … just need the numbers on the back".
  { id: "gift-card-or-crypto", level: "warning", pattern: new RegExp(String.raw`\b(?:vouchers?|gift ?cards?|itunes|google play|steam|amazon cards?)\b[^\n]{0,90}\b(?:numbers?|codes?|pins?)\b${near(30)}\b(?:back|photo|picture|pic|send|text|read)\b|\b(?:numbers?|codes?)\b${near(15)}\bon the back\b${near(40)}\b(?:vouchers?|gift ?cards?)\b`, "gi") },
  // An adult asking a young person to keep a meeting from their family.
  { id: "secrecy", level: "warning", pattern: new RegExp(String.raw`\bdon'?t (?:bring|tell|let|show)\b${near(25)}\b(?:ur|your|my|the) (?:mum|mom|mam|dad|parents?|teacher|friends?|brother|sister)\b`, "gi") },
  { id: "asks-for-code", level: "warning", pattern: new RegExp(String.raw`\b(?:send|share|tell|give|read|forward|reply with|text|confirm|enter|provide|pass on|repeat)\b${near(40)}${CODE}|\b${CODE}${near(30)}\b(?:we|i) (?:just )?(?:sent|texted)|\bread (?:it|them) (?:back|out)\b|\bsent my ${CODE}|\b${CODE}${near(60)}\b(?:send|forward|pass|read|text|give) (?:it|them|that) (?:back|on|over|to me)|\b(?:code|number) (?:i'?ve |i have |we'?ve )?(?:just )?(?:sent|texted) (?:you|to you)${near(30)}\b(?:back|to me)\b|\bthe code [a-z]+ sends you\b|\bwhat(?:'s| is)\b${near(40)}\b(?:(?:\d|four|six|eight)[- ]digit |verification |security |one[- ]time |login |log-in |sign-in )(?:code|number|pin)\b|\bwhat(?:'s| is)\b${near(40)}${CODE}${near(40)}(?:\b(?:sent|texted|came through|just come|just got)\b|\bfrom (?:your|the) (?:bank|app|banking app)\b)|\b(?:pop|put|stick|type)\b${near(20)}\b(?:\d|four|six|eight) (?:numbers|digits)\b`, "gi") },
  { id: "asks-for-details", level: "warning", pattern: new RegExp(String.raw`\bwhat(?:'s| is| are) (?:your|the)\b[^.!?\n]{0,30}?\b(?:(?:long )?card (?:number|details)|long number on (?:the back of )?(?:your|the) card|bank (?:card )?details|sort code|account number|cvv|security number|online banking (?:password|details)|banking password|card pin|pin(?: number)?)\b(?! (?:for|to) (?:the )?(?:bike|lock|door|gate|garage|locker|padlock|safe))|\b${ACT}\b${near(40)}${DETAILS}|\b(?:send|share) (?:me )?(?:a )?(?:pic|photo|picture) of your (?:bank )?card|\bconfirm (?:it'?s|that it'?s) you\b|\benter your (?:roblox |steam |apple |)?(?:username|password)|\b(?:with|using|by entering|by giving|by providing) (?:your |the )?(?:card|bank|account|banking|payment|billing|login|personal)(?: card)? (?:details|number|info(?:rmation)?)\b|\bhave your (?:bank |debit |credit )?(?:card|pin|card and pin|card details|bank details)(?: and (?:pin|card|details))? (?:ready|to hand|handy)\b|\b(?:send|give|tell) (?:us|me) your (?:policy|account|card|customer|reference) number\b`, "gi") },
  { id: "asks-to-log-in-or-pay-by-link", level: "warning", pattern: new RegExp(String.raw`\b(?:log ?in|sign ?in|login)\b(?! (?:through|via|in|using) (?:our|the|your) (?:app|official))${near(30)}(?:link|here|below|using|at|to (?:claim|secure|restore|unlock|increase|keep|confirm|verify))|\b(?:click|tap|open|visit|follow|go to|use)\b${near(25)}(?:link|here|below|website|page|url)${near(40)}\b(?:pay|claim|verify|confirm|update|log ?in|sign ?in|unlock|restore|reschedule|book|apply|renew|cancel|secure|submit|enter|fill in|receive)\b|\b(?:pay|claim|verify|confirm|update|unlock|restore|reschedule|renew|cancel|apply|book|appeal|upgrade|submit)\b${near(50)}\b(?:here|at|via|below|link|now:|today:)\s*(?::|https?:|www\.|[a-z0-9-]+\.[a-z]{2,})|\breply\b${near(20)}\b(?:then|and|to)\b${near(15)}\b(?:re-?open|open|receive|get|activate|enable)\b${near(20)}\b(?:link|message)\b|\bre-?open this (?:message|text)\b|\bclick the link to (?:receive|accept|get|claim)\b`, "gi") },
  { id: "remote-access", level: "warning", pattern: /\b(?:anydesk|teamviewer|quick ?support|rustdesk|ultraviewer|logmein|supremo|screenconnect|zoho assist|splashtop|getscreen|remote (?:support|desktop|access) (?:app|tool|software))\b|\b(?:share|sharing) (?:your |the )?screen (?:with (?:me|us|him|them|our)|so (?:i|we) can (?:see|help|fix|check))\b|\b(?:give|hand) (?:me|us|him|them) (?:control|access|remote access) (?:of|to) your (?:computer|laptop|pc|phone|device|machine|screen|mobile|ipad|iphone|mac|macbook|tablet|bank(?:ing)?|online banking|bank account|banking app)\b|\b(?:hop|jump) on (?:to )?your (?:screen|computer|laptop|pc|phone|ipad|iphone|mac|macbook|tablet)\b|\bget on (?:to )?your screen\b|\b(?:accept|approve|(?:tap|click|press|hit) (?:on )?(?:allow|accept|approve|ok|yes))\b(?: (?:the |this |that )?(?:request|connection|prompt|invitation|invite|pop-?up|box|message))?[^.!?\n]{0,40}\b(?:pops? up|pop-?up|on your screen|appears|see your screen)\b|\b(?:take|have|get|give (?:me|us)) (?:control|remote control) of your (?:screen|computer|laptop|pc|phone|device|machine|ipad|iphone|mac|macbook|tablet)\b|\blet (?:me|us|him|her|them) (?:get|go|log) (?:on|onto|in|into) your (?:computer|laptop|pc|machine|device|phone)\b|\b(?:install|put|download|add)\b (?:the |a |an |our |this )?(?:security|support|protection|remote|banking security) app\b|\b(?:fix|remove|repair) it remotely\b|\bfollow my instructions\b|\b(?:let|allow) (?:me|us|him|her|them|our [a-z]+|the [a-z]+)(?: to)? (?:log ?(?:onto|on to|into|in to)|get (?:onto|into)|access|connect to) your (?:computer|laptop|pc|machine|device|phone)\b|\bput (?:the |this |an |our )?(?:[a-z]+ )?(?:app|software|program) (?:i|we)(?:'ve| have)? (?:just )?(?:sent|texted|gave|emailed)\b|\b(?:download|install|open) (?:the |this |a |an )?(?:[a-z]+ )?(?:app|software|program|tool) (?:i|we)(?:'ve| have)? (?:just )?(?:sent|texted|gave|emailed|send|text)\b|\b(?:download|install|put)\b (?:the |this |a |an |our )?(?:[a-z]+ )?(?:app|software|program|tool)\b[^.!?\n]{0,40}\bso (?:we|i|he|she|they|(?:our|the|an?) [a-z]+) can (?:check|access|see|fix|connect|look|help|sort|get)\b|\binstall (?:the |a |our )?(?:security|support|protection|remote) app\b|\b(?:switch on|turn on|go to|sit at) your (?:computer|laptop|pc)\b|\b(?:connect|log ?in|get) (?:to|into|onto) (?:it|your (?:computer|laptop|pc|device|router))\b[^.!?\n]{0,30}\b(?:clean|fix|check|remove|stop|repair)|\b(?:download|install) (?:the |this |a |an )?(?:program|app|software|tool) (?:i|we) (?:tell|give|send)|\bwebsite i (?:give|send|tell)|\b(?:access|connect) to your (?:computer|laptop|pc|phone|device)\b|\b(?:download|install) (?:an |the |this |our )?(?:app|software|program)\b[^.!?\n]{0,40}\b(?:engineer|support|technician|help you|fix)/gi },
  { id: "safe-account", level: "warning", pattern: /\b(?:safe|secure|holding|protected) account\b|\bprotect your (?:money|savings|funds)\b|\bmove (?:your|the|all your) (?:money|savings|funds)\b|\bcourier\b[^.!?\n]{0,30}\b(?:collect|pick up|come)\b|\b(?:put|write|seal)\b[^.!?\n]{0,40}\byour pin\b|\bhand (?:over )?your (?:card|cash)\b|\bwithdraw [^.!?\n]{0,30}cash\b|\bsecure your (?:money|savings|funds|cash)\b|\b(?:new |protected |safe |secure )?account (?:in your name|we (?:give|provide|send))\b|\bto protect your (?:money|savings|funds)\b|\bcheck the (?:notes|cash) for\b/gi },
  { id: "changed-bank-details", level: "warning", pattern: /\b(?:bank|account|bank details|payment details)(?: has| have| is)? (?:changed|changing)\b|\b(?:our|my) (?:usual|old) (?:account|one|bank) (?:has|is|isn'?t)\b|\bnew (?:bank )?account(?: details)?\b|\b(?:to|into|in) the account (?:below|above|details below)\b|\bsort code:? ?\d{2}[- ]?\d{2}[- ]?\d{2}\b|\bnot the old ones?\b|\binstead of the (?:old|usual)\b/gi },
  { id: "call-a-mobile", level: "warning", pattern: new RegExp(String.raw`\b(?:call|ring|phone|contact|text|whatsapp)\b${near(40)}\+?(?:44\s?7|07)\d{3}\s?\d{3}\s?\d{3}\b|\b(?:call|ring|phone) (?:the|this) number (?:in|on|below|above|provided|given|we gave)\b(?! the back)`, "gi") },
  { id: "account-threat", level: "check", pattern: /\b(?:account|card|profile|page|licen[cs]e|subscription|membership|service|contract|insurance|internet|mailbox)\b[^.!?\n]{0,30}\b(?:suspended|locked|limited|restricted|closed|frozen|compromised|on hold|disabled|deleted|deactivated|expired?|cancell?ed|cut off|disconnected|reported|stopped|blocked|overdue|hacked|infected)\b|\bfraudulent (?:activity|transactions?|payments?|use)\b|\b(?:enforcement|bailiff) (?:action|agents?|officers?)\b|\bdebt collect|\bwarrant\b|\btax discrepancy\b|\b(?:unable|could not|couldn'?t) (?:to )?(?:take|process|collect) (?:your |the )?(?:last |latest )?payment\b|\bpayment (?:issue|problem)\b|\bcould not be paid\b|\bwas unsuccessful\b|\bcut(?:ting)? (?:off )?your (?:broadband|internet|service|phone|line|power|electricity|gas)\b|\bcutting off\b|\b(?:error|warning) reports\b|\busing your (?:internet|connection|wifi)\b|\b(?:unusual|suspicious) (?:activity|sign-?in|log-?in|transactions?|payment)\b|\b(?:payment|direct debit) (?:has )?(?:failed|declined|was unsuccessful|bounced)\b|\bfailed payment\b|\barrest warrant\b|\b(?:prosecution|legal action|bailiffs|court action)\b|\bhas a virus\b|\bnew (?:device|payee)\b[^.!?\n]{0,40}\b(?:registered|added)\b|\bstorage is full\b|\balmost full\b|\b(?:has been|was|were|have been) charged\b|\bpassword (?:will )?expires?\b/gi },
  { id: "too-good-to-be-true", level: "check", pattern: /\bguaranteed (?:returns?|profits?|income)\b|\bdouble your money\b|\bearn £?\d[\d,]* (?:a|per) (?:day|week|hour)\b|\binvestment (?:opportunity|platform)\b|\btrading platform\b|\b(?:selected|chosen) (?:to receive|for)\b|\bfree (?:robux|v-?bucks|iphone|gift)\b|\b(?:loyalty )?(?:discount|bonus|voucher|grant|rebate|reward|compensation)\b[^.!?\n]{0,30}\b(?:claim|ready|waiting|receive|apply|selected|eligible)\b|\b(?:claim|receive) (?:your |the |a )?(?:£\s?\d[\d,]*|voucher|bonus|grant|rebate|reward|payment)|\bgifted\b|\byou (?:are|'re) (?:eligible|entitled)\b|\bsimple (?:online )?tasks?\b|\bliking videos\b|\bwork(?:ing)? from home\b[^.!?\n]{0,30}£|\bno experience (?:needed|required|necessary)\b|£\s?\d[\d,]*(?:\s?(?:-|–|to)\s?£?\d[\d,]*)? (?:a|per) (?:day|hour|week)\b|\brisk[- ]free\b|\b\d+(?:\.\d+)?% (?:every|a|per) (?:day|week)\b|\b(?:turns?|turned|grow|grew) £\s?\d[\d,]* into £|\byou'?ll (?:have|get|see|make|earn) £\s?\d|\bmade me £|\bworth £\s?\d|\bwe owe you\b|\boverpayment\b|\bcan (?:recover|get back) (?:the |your )?(?:money|funds)\b|\bunlock (?:up to )?\d+% (?:of )?(?:your )?(?:pension)?|\brelease (?:your |the )?pension\b|\binheritance\b|\brepay you (?:double|twice|triple)\b|\bunclaimed (?:[a-z ]{0,15})?(?:prize|refund|payment|winnings|funds)\b/gi },
  { id: "asks-to-click", level: "check", pattern: /\b(?:click|tap|follow|open|visit)\b[^.!?\n]{0,20}\b(?:the |this |our )?(?:link|here|below)\b|\b(?:apply|renew|claim|pay|verify|update|confirm|book|reschedule|upgrade|unlock|restore|cancel)\b[^.!?\n]{0,25}\b(?:here|below|online now)\b|\breply (?:yes|y|stop|1|ok|no)\b|\bis (?:this|that) you\b|\blog ?in (?:to|on) (?:the|your) [a-z]+ (?:portal|site|account)\b|\bpress (?:1|one|\d)\b|\b(?:rebook|reactivate|activate|accept|collect|choose)\b[^.!?\n]{0,25}\b(?:here|below|online now)\b|\bcall (?:us |me )?(?:on |now |back )?(?:0|\+44\s?)\d{3}/gi },
  { id: "moves-to-private-chat", level: "check", pattern: /\b(?:message|text|contact|add|chat (?:with|to)) me on (?:whatsapp|telegram|signal|snapchat|instagram|kik)\b|\bmove (?:this|our chat) to (?:whatsapp|telegram)\b/gi },
  { id: "gift-card-or-crypto", level: "warning", pattern: /\b(?:gift ?cards?|(?:itunes|apple|google play|steam|amazon|ebay|xbox|playstation|psn) (?:gift )?(?:cards?|vouchers?)|bitcoin|crypto(?:currency)?|usdt|tether|btc)\b/gi },
  // Asks and threats aimed at children and teens: intimate pictures, threats to share them, and free game currency.
  { id: "asks-for-images", level: "warning", pattern: /\b(?:send|show|give|swap|trade)\b[^.!?\n]{0,25}\b(?:nudes?|naked|topless|underwear|private (?:pics?|photos?|pictures?)|sexy (?:pics?|photos?|pictures?)|spicy (?:pics?|photos?))\b|\b(?:pics?|photos?|pictures?|selfies?|videos?) of (?:you|yourself)\b[^.!?\n]{0,40}\b(?:in (?:bed|your underwear|the bath|your room)|alone|no one|nobody|between us|delete|private|our secret)\b/gi },
  // Threats that need no picture word. Every other picture threat is in imageThreat() below.
  { id: "image-threat", level: "warning", pattern: /\bunless you pay\b|\bor (?:i|we)(?:'ll| will) (?:post|leak|spread|expose)\b/gi },
  { id: "game-freebie", level: "warning", pattern: /\bfree (?:robux|v-?bucks|nitro|discord nitro|skins?|gems|diamonds|minecoins|battle ?pass|primogems|valorant points|fortnite skins?)\b|\b(?:robux|v-?bucks|nitro|skins?|gems) (?:generator|giveaway|hack|glitch)\b|\bclaim (?:your )?(?:free )?(?:robux|v-?bucks|nitro|skins?|battle ?pass|gems)\b/gi },
  { id: "pressure", level: "check", pattern: /\b(?:urgent(?:ly)?|immediately|right now|right away|asap|as soon as possible|within (?:the next )?(?:\d+|one|two|24|48) ?(?:hours?|hrs?|minutes?|mins?)|today only|final (?:notice|warning|reminder|demand)|last chance|act now|(?:account|card|service|access|licen[cs]e|membership|profile|photos|files|data|emails|messages)(?: will| may) be (?:suspended|closed|locked|blocked|frozen|cancelled|deleted)|before it'?s too late|before it expires|within \d+ ?(?:hours?|hrs?|days?)|to avoid (?:a |any )?(?:fine|charge|fee|prosecution|interruption|restrictions?|suspension|being)|limited (?:time|spaces)|(?:spaces|places) are limited|expires? (?:today|tonight|soon)|(?:to )?avoid (?:a |any |your |the )?(?:disconnection|losing|loss|late (?:fees?|charges?)|penalt(?:y|ies)|court|cancellation|permanent|being cut off)|before (?:spaces|places|slots|stock|it|they|tickets) (?:run|runs|sell|sells|go|goes|are|is) (?:out|gone|released|taken)|(?:spaces|places|slots) (?:are )?(?:running|run|filling) (?:out|up|fast)|only \d+ (?:left|remaining|spaces|places)|lots of interest|or (?:i|we) will (?:send|share|post|tell|report|contact|publish)|(?:if you )?miss(?:ed)? the call|may be issued|this week only|today,? (?:or|before))\b/gi },
  { id: "secrecy", level: "check", pattern: /\b(?:don'?t tell (?:anyone|anybody|dad|mum|mom|mam|nan|gran|the bank|your bank|them)|please don'?t tell|keep (?:this|it) (?:between us|secret|quiet|to yourself|private)|don'?t mention (?:this|it)|tell no one|don'?t tell anyone yet|(?:must|should) not (?:discuss|tell|mention)|do not (?:discuss|tell anyone|mention)|don'?t (?:discuss|mention)|keep (?:this|it|everything) (?:confidential|between)|(?:this is|it'?s|is) (?:strictly )?confidential|tell nobody|don'?t tell (?:the )?(?:bank staff|staff|cashier|police)|don'?t tell (?:mum|dad|my mum|my dad))\b/gi },
  { id: "parcel-fee", level: "check", pattern: /\b(?:(?:re-?delivery|delivery|customs|shipping|postage|handling) (?:fee|charge|payment)|parcel (?:is |has been )?(?:on hold|held|waiting|could not be delivered|undeliverable)|missed (?:a |your )?(?:delivery|parcel)|reschedule (?:your |the )?delivery|(?:held|waiting|on hold|stuck|returned) (?:at|to) (?:our|the|a) (?:depot|warehouse|sorting)|returned to (?:the )?sender|unpaid (?:shipping|delivery|customs|postage) (?:fee|charge|cost)|customs (?:payment|fee|charge|duty)|redelivery (?:cost|fee)|address (?:was|is) incomplete|(?:could not|couldn'?t|unable to|tried to) deliver)\b/gi },
  { id: "prize-or-refund", level: "check", pattern: /\b(?:you(?:'ve| have) won|claim (?:your|the) (?:prize|reward|refund|winnings|compensation)|tax (?:refund|rebate)|you are (?:owed|due|eligible for) a (?:refund|rebate|payment)|(?:energy|council tax|cost of living) (?:rebate|refund|payment) (?:is )?(?:waiting|due|ready)|(?:number|email|name) (?:has been|was) (?:chosen|selected|picked)|(?:monthly|weekly|prize) draw|due (?:a|an) (?:[a-z]+ )?(?:refund|rebate|reduction)|qualify for (?:the|a|an) (?:[a-z]+ )?(?:rebate|refund|grant|payment|reduction)|refunding (?:people|customers)|owed (?:a )?£)\b/gi },
  { id: "authority-story", level: "check", pattern: /\b(?:detective|police (?:officer|constable)|(?:pc|dc|ds|di) [a-z]+ from|from the (?:met|police|fraud squad|national crime agency|serious fraud office)|under investigation|investigation into|we have arrested|(?:i'?ve|i have|has|have) been arrested|an officer will|bail money|solicitor will (?:ring|call)|fraud (?:prevention|team|department|investigations?)|(?:microsoft|windows|apple|bt|openreach|virgin media|sky) (?:support|technical|security)|i'?m from (?:openreach|bt|microsoft|your bank)|this is your bank)\b/gi },
  { id: "payment-alert", level: "check", pattern: new RegExp(String.raw`\bdid you (?:just )?(?:attempt|make|try|authori[sz]e|request|send|purchase|order)\b${near(40)}(?:\b(?:payment|transaction|purchase|to pay|transfer|order)\b|£)|\b(?:a )?(?:charge|payment) of £\s?[\d,.]+${near(40)}\bwill be (?:taken|charged|debited)|\bto (?:cancel|dispute|stop|reverse|query) (?:this|the) (?:order|payment|transaction|charge|renewal)\b|\brenewed for £|\bif (?:this|it) wasn'?t you\b|\bif not,`, "gi") },
  { id: "job-offer", level: "check", pattern: /\b(?:part[- ]time|remote|flexible|online|home[- ]based|work from home) (?:roles?|jobs?|positions?|work|opportunit(?:y|ies))\b|\bsaw your (?:profile|cv|resume)\b|\b(?:hr assistant|recruiter|recruitment (?:agent|team)|we are hiring|we'?re hiring)\b|\breviewing products\b/gi },
  { id: "famous-name", level: "check", pattern: /\b(?:martin lewis|elon musk|richard branson|deborah meaden|peter jones|holly willoughby|ant mcpartlin|jeremy clarkson|king charles|prince william)\b|\b(?:my|a) (?:mentor|crypto (?:co[a]ch|expert|trader))\b/gi },
  { id: "dismisses-warning", level: "check", pattern: /\b(?:ignore|don'?t worry about|never mind|disregard|forget) (?:the |that |this |any |your |the )?(?:bank'?s |security |fraud )?(?:warning|alert|pop-?up|bank'?s message|security message|fraud message)s?\b/gi },
  { id: "avoids-a-call", level: "check", pattern: /\bdon'?t (?:ring|call) me\b|\bcan'?t (?:take|answer) (?:calls|the phone)\b|\bmy (?:mic|microphone|speaker) (?:is )?(?:broken|not working)\b|\bcan'?t explain (?:now|right now|yet)\b/gi },
];

// "I'll transfer £20 tonight" or "I'll enter the gate code when we arrive" is the writer acting, not an ask.
/**
 * Everyday family and school wording that grooming also uses ("from your parents", "I'll pick you up tonight", "wait by
 * the gates", "something for you", "send your address", "I'll drop by"). On its own it is an ordinary message, so it
 * counts as an approach only beside a grooming cue elsewhere in the message: secrecy, age, being alone, pictures or a
 * private app (Neon review, PR 312 finding 8).
 */
// Never on the list: parents asleep, in bed or not home, a new phone, a taxi sent (Neon re-confirm, PR 312 finding 2).
const EVERYDAY_PHRASES = String.raw`from (?:your |ur )?(?:parents|mum|dad|mom)|wait (?:round|around|by|behind)|(?:parents?|mum|dad|mom|your folks)\b.*\b(?:are out|is out|are away|working late)|(?:i'?ll|i will) (?:buy|get|give) (?:u|you) (?:a )?(?:lift|present|gift)|somethin(?:g)? (?:4|for) (?:u|you)|(?:pick (?:you|u) up|collect (?:you|u))\b.*\btonight|send (?:ur|your) address|i'?ll drop by|chat privately`;
const EVERYDAY_APPROACH = new RegExp(`^(?:${EVERYDAY_PHRASES})$`, "i");
// Another of the same phrases elsewhere in the message is a second cue: two never excuse each other.
const ANOTHER_EVERYDAY_APPROACH = new RegExp(String.raw`\b(?:${EVERYDAY_PHRASES})\b`, "i");
const GROOMING_CONTEXT = /\b(?:secrets?|between us|don'?t (?:tell|show|bring)|tell no|no ?one|nobody|no ?1|keep (?:this|it|us|quiet)|(?:stay|be) quiet|hide|hidden|delete|alone|how old|(?:ur|your|my) age|(?:i'?m|im|ur|you'?re|you are|aged?) (?:1[0-7]|twelve|thirteen|fourteen|fifteen|sixteen)|year (?:[7-9]|1[0-3])|young(?:er)?|mature|special to me|private(?:ly)?|snap(?:chat)?|telegram|kik|discord|cam|webcam|pics?|photos?|selfies?|nudes?|vape|my (?:car|house|place|flat)|parents? (?:home|out|away)|(?:mum|dad) (?:is |'s )?out|robux|v-?bucks|babe|(?:what'?s|whats|send|give me) (?:ur|your) address|come (?:to|round|over to) (?:ur|your) (?:house|place)|in (?:ur|your) (?:town|area)|go(?:es)? to bed|asleep|(?:aren'?t|isn'?t|won'?t be|not) (?:in|home)|sneak(?:ing)? out|come over|new phone|uber|taxi|cab|pick (?:you|u) up|drop by)\b/i;
function everydayApproach(text: string, start: number, matched: string): boolean {
  if (!EVERYDAY_APPROACH.test(matched)) return false;
  // "When your parents are out" is waiting for them to go, not news about them.
  if (/\bwhen\s+$/i.test(text.slice(Math.max(0, start - 20), start).replace(/(?:your|ur)\s+$/i, ""))) return false;
  const rest = text.slice(0, start) + " ".repeat(matched.length) + text.slice(start + matched.length);
  return !GROOMING_CONTEXT.test(rest) && !ANOTHER_EVERYDAY_APPROACH.test(rest);
}
// "Your appointment is Tue at 2pm. Call us to cancel if you can't attend" and a bank's "if you didn't authorise this,
// call the number on the back of your card" are the genuine calls, not a call-back lure (Neon review, PR 312 finding 8).
// Never when the message gives a number of its own to call (Neon re-confirm, PR 312 finding 1).
// Any country code, "+44 (0) 330 …", "(020) 7946 0123" and "0330.123.4567" too, on one line; a date ("02.03.2026 14:30")
// is never a number (Neon reviews, PR 312).
const SUPPLIED_NUMBER = /(?:\+[ \t\u00a0]?\d{1,3}(?:[ \t\u00a0.-]*\(0\))?|(?<![\d£$€.,(\/-])\(?[ \t\u00a0]?0(?!\d[.\/-]\d{2}[.\/-](?:19|20)\d{2}\b))(?:[ \t\u00a0().-]*\d){8,}/;
const NUMBER_YOU_HAVE = /\bnumber on the back of your card\b|\bnumber (?:you|you'?ve) (?:already )?(?:know|trust|have)\b/i;
const APPOINTMENT = /\b(?:appointment|booking|reservation)\b/i;
const CANCEL_OR_MOVE = /\b(?:cancel|reschedule|re-?book|re-?arrange|can'?t (?:attend|make it|come))\b/i;
function genuineCall(text: string, matched: string): boolean {
  if (SUPPLIED_NUMBER.test(text)) return false;
  if (/^if you didn/i.test(matched)) return NUMBER_YOU_HAVE.test(text);
  return APPOINTMENT.test(text) && CANCEL_OR_MOVE.test(text);
}

const SELF_ASKS: SignalId[] = ["asks-for-money", "asks-for-code", "asks-for-details", "remote-access"];
// Everyday codes that aren't security codes: WiFi, doors, dress codes, discounts, postcodes.
export const EVERYDAY_CODE = /\b(?:wi-?fi|router|door|gate|alarm|dress|discount|promo|voucher|post|area|zip) (?:password|code)\b|\b(?:netflix|disney\+?|spotify|prime video|iplayer|now tv|sky go|youtube premium) password\b|\bpassword for (?:the )?(?:netflix|disney\+?|spotify|prime video|iplayer|now tv|sky go|youtube premium)\b|\b(?:password|code) for (?:the |your )?(?:wi-?fi|router|front door|door|gate|alarm|\d+% off|discount)\b|\bpostcode\b/gi;
const WIFI_PASSWORD = EVERYDAY_CODE;
/** The sentence holding a position, so a context word may come before or after the cue. */
export function sentenceAround(text: string, at: number): string {
  const before = text.slice(0, at).search(/[^.!?\n]*$/);
  const after = text.slice(at).search(/[.!?\n]/);
  return text.slice(before, after < 0 ? text.length : at + after);
}
// "In the meeting, can you share your screen?" is work. "Share your screen with me on Zoom so I can fix your
// bank account" is not, so money words cancel the exemption.
const MEETING_WORD = /\b(?:meeting|zoom|teams|class|slides|presentation|lesson|webinar|google meet|on the call|in the call)\b/i;
const MONEY_WORD = /\b(?:bank|banking|account|refund|payment|money|card|transfer|virus|hacked|fix)\b/i;
export function meetingShare(sentence: string): boolean {
  return MEETING_WORD.test(sentence) && !MONEY_WORD.test(sentence);
}
const NOT_PRESSING = /\b(?:nothing|not|non|no|isn'?t|is not|nothing too|not too)[- ]$/i;
export const ON_OWN_SCREEN = /\b(?:on|into) (?:your|the) (?:apple tv|fire tv|tv|telly|television|smart tv|console|xbox|playstation|ps5|fire stick|roku|sky box|sky glass|sky q|chromecast)\b/i;
function selfAction(text: string, start: number, matched: string): boolean {
  if (/^send (?:a |the |our )?courier\b/i.test(matched)) return false;
  // "We'll take control of your screen" is never a helpful self-action.
  if (/\b(?:control|remote|screen|anydesk|teamviewer|quick ?support|zoho|splashtop)\b/i.test(matched)) return false;
  return SELF_SUBJECT.test(text.slice(Math.max(0, start - 30), start));
}

export const SELF_SUBJECT = /(?<!\b(?:can|could|shall|may) )\b(?:i|we)(?:'ve|'m|'ll|'d| have| am| will| can| could| just| already| also)*\s+(?:just |already |also )?$/i;

/** True only when a prohibition in the same clause governs the cue, as in "we will never ask for gift cards". */
export function negated(text: string, start: number): boolean {
  let prefix = text.slice(Math.max(0, start - 110), start).replace(NOT_A_PROHIBITION, " ");
  let cut = -1;
  for (const brk of prefix.matchAll(CLAUSE_BREAK)) {
    const end = (brk.index ?? 0) + brk[0].length;
    // "we will never ask for your PIN, or to move money": a list that carries on after a comma stays inside the "never".
    if (/^[,;]/.test(brk[0]) && (/^\s*(?:or|and|nor)\b/i.test(prefix.slice(end)) || /^[^,;.!?]{0,40}[,;]\s*(?:or|and|nor)\b/i.test(prefix.slice(end)))) continue;
    cut = end;
  }
  if (cut >= 0) prefix = prefix.slice(cut);
  return NEGATION.test(prefix);
}

// ---- Picture threats (sextortion) ----
// The message is first read in plain words ("ur noodz" -> "your nudes", "📸➡️ every1" -> "pics to everyone", common
// misspellings of the key words), then judged from a few general facts: a picture, spreading it, an audience, and a
// threat. Each threat shape is its own branch. Offsets map back to the message as written.

// Text-speak and slang, word for word.
const PLAIN: Record<string, string> = {
  u: "you", ya: "you", yu: "you", ur: "your", yr: "your", yor: "your", youre: "you're", r: "are", im: "i'm", ima: "i'm gonna", imma: "i'm gonna",
  ill: "i'll", il: "i'll", wil: "will", wl: "will", gna: "gonna", gunna: "gonna", goin: "going", dont: "don't", dnt: "don't", wont: "won't",
  cant: "can't", ive: "i've", hav: "have", haf: "have", evry: "every", wat: "what", wot: "what", c: "see", cya: "see you", 2: "to", ppl: "people", every1: "everyone", evry1: "everyone", evryone: "everyone", everyon: "everyone",
  errbody: "everyone", erryone: "everyone", evrybody: "everyone", gc: "group chat", groupchat: "group chat", ig: "insta", snapchat: "snap",
  pix: "pics", picz: "pics", pixs: "pics", pixx: "pics", piks: "pics", pics: "pics", piccies: "pics", piccys: "pics", pitchers: "pictures",
  nudez: "nudes", noods: "nudes", noodz: "nudes", nuds: "nudes", nudse: "nudes", nudds: "nudes", nudess: "nudes", n00ds: "nudes", n00dz: "nudes",
  nudies: "nudes", nood: "nude", vidz: "vids", vidd: "vids", vidds: "vids", vds: "vids", fotos: "photos", foto: "photo", sned: "send",
  snd: "send", sendin: "sending", sendn: "sending", poast: "post", pst: "post", postin: "posting", postn: "posting", leakin: "leaking",
  leakn: "leaking", sharin: "sharing", exposin: "exposing", uploadin: "uploading", tho: "though", rn: "right now", asap: "asap",
};
// Longer key words, matched despite a slip of the finger ("phtos", "vidoes", "sahre", "colleages").
const KEY_WORDS = ["pictures", "picture", "photos", "videos", "video", "nudes", "selfies", "screenshots", "screenshot", "recording", "recordings",
  "share", "sharing", "upload", "uploading", "expose", "exposing", "posting", "leaking", "everyone", "everybody", "contacts", "followers",
  "instagram", "snapchat", "tiktok", "onlyfans", "colleagues", "family", "friends", "deepfake", "photoshopped", "naked", "intimate"];
// Real words one slip away from a key word, never read as it.
const NOT_KEY = new Set(["shame", "shake", "shape", "shore", "spare", "stare", "snare", "shard", "sharp", "shire", "shared", "shares", "phones",
  "nodes", "dudes", "nukes", "rudes", "nude", "unload", "upload", "fiends", "sparing", "shaving", "staring", "shoring", "hosting", "costing",
  "posing", "pouting", "potting", "porting", "leaning", "leaping", "peaking", "leaving", "contract", "contracts", "rewording", "picturesque",
  "pictured", "videoed", "familiar", "families", "friendly", "friend", "naked", "named", "baked", "raked", "everyone", "expos", "exposed",
  "photo", "videos", "posted", "screens", "deepfakes", "intimately", "colleague", "recorded", "recorder", "followed", "follower"]);
function slips(a: string, b: string): number {
  // Edit distance with swapped neighbours ("sahre"), stopping early past 2.
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
function plainWord(word: string): string {
  const lower = word.toLowerCase();
  if (PLAIN[lower] !== undefined) return PLAIN[lower];
  if (lower.length < 5 || NOT_KEY.has(lower) || KEY_WORDS.includes(lower) || !/^[a-z]+$/.test(lower)) return word;
  for (const key of KEY_WORDS) if (key[0] === lower[0] || key[1] === lower[1]) {
    if (slips(lower, key) <= (key.length >= 8 ? 2 : 1)) return key;
  }
  return word;
}
// Emoji that stand for words in these threats.
const EMOJI_WORDS: [RegExp, string][] = [[/[📸📷🎥📹🤳🎞]/u, "pics"], [/[💰💵💷💶💸🤑]/u, "money"], [/[➡→⟶👉]/u, "to"], [/[⏰⏳⌛]/u, "deadline"]];
/** The message in plain words, and for each of its characters the place in the message it came from. */
function plainText(text: string): { plain: string; at: number[] } {
  let plain = "";
  const at: number[] = [];
  const add = (piece: string, from: number) => { for (let i = 0; i < piece.length; i++) { plain += piece[i]; at.push(from); } };
  let last = 0;
  for (const token of text.matchAll(/\p{Extended_Pictographic}|[➡→⟶]|[^\s\p{Extended_Pictographic}➡→⟶]+/gu)) {
    const from = token.index ?? 0;
    const gap = text.slice(last, from);
    if (plain) add(/\n/.test(gap) ? "\n" : " ", from);
    last = from + token[0].length;
    const emoji = EMOJI_WORDS.find(([pattern]) => pattern.test(token[0]));
    if (/^\p{Extended_Pictographic}$|^[➡→⟶]$/u.test(token[0])) { add(emoji ? emoji[1] : "", from); continue; }
    const [, lead, core, tail] = token[0].match(/^([^\p{L}\p{N}]*)([\s\S]*?)([^\p{L}\p{N}]*)$/u)!;
    add(lead, from);
    const word = plainWord(core);
    for (let i = 0; i < word.length; i++) { plain += word[i]; at.push(from + lead.length + Math.min(i, Math.max(0, core.length - 1))); }
    add(tail, from + lead.length + core.length);
  }
  return { plain, at };
}

/** Picture words, in one place, after plainText(): "pics", "nudes", "vids", "screenshots", "what you sent me" and so on. */
export const PICTURE = String.raw`(?:pics?|pictures?|photos?|photographs?|selfies?|vids?|videos?|clips?|nudes?|screenshots?|screen ?shots?|screen ?recordings?|recordings?|images?|footage|snaps|(?:your|the|those|these) (?:sends|content|stuff)|what (?:you|i) (?:sent|showed|did)(?: me| you| to me| on (?:cam|camera|facetime|video|call))?|(?:the|those|that|these) (?:ones|things|stuff) (?:you|we|i) (?:sent|did|made|have|'ve got|got|saved|kept)|(?:the|that|our|those) (?:video ?calls?|facetimes?|cam (?:session|call|show)s?))`;
// Fake or edited pictures of the reader.
const FAKE = String.raw`(?:deep ?fakes?|fake (?:nudes?|pics?|photos?|videos?|images?|porn)|photoshop(?:ped|ping)?|edit(?:ed|ing)? (?:pics?|photos?|images?|videos?|you)|ai[- ](?:nudes?|pics?|photos?|images?|videos?|porn|generated)|nudify|undress(?:ing)? app|(?:put|stick|paste|edit|swap) (?:your|you'?re) face)`;
const FAKE_OF_YOU = new RegExp(String.raw`\b${FAKE}\b${near(40)}\b(?:you|your|you'?re)\b|\b(?:you|your)\b${near(40)}\b${FAKE}\b|\b(?:put|stick|paste|edit|swap) (?:your|you'?re) face\b`, "i");
// Words that make any picture intimate.
const INTIMATE = /\b(?:(?:see|seeing|watch|watching) (?:you|u) (?:like (?:i|we) (?:did|do|have)|naked|like that|the way i (?:do|did))|nudes?|naked|intimate|explicit|sexy|topless|sexual|porn\w*|lewds?|nsfw|risqu\w*|thirst ?traps?|sex ?tapes?|sex videos?|camming|adult (?:sites?|websites?|content|videos?|platforms?)|(?:spicy|naughty|dirty|private) (?:pics?|pictures?|photos?|snaps?|vids?|videos?|content|ones|stuff|selfies?)|xxx|onlyfans|underwear|no clothes|nothing on|masturbat\w*|wank\w*|touching yourself|privates|boobs|tits|dick|cock|pussy)\b/i;
// "your nudes", "your private pics", "those clips": a picture of the reader's own.
const YOUR_PICTURE = new RegExp(String.raw`\b(?:your|those|these|all your|all of your|all them|them)\s+(?:(?:naked|nude|sexy|private|intimate|dirty|spicy|little|lil|special|secret|old)\s+)?${PICTURE}\b`, "i");
// Spreading pictures. "send", "show" and "give" are everyday, so they count only with an audience; never "send me".
const SPREAD = String.raw`(?:shar(?:e|es|ed|ing)|post(?:s|ed|ing)?|leak(?:s|ed|ing)?|spread(?:s|ing)?|upload(?:s|ed|ing)?|expos(?:e|es|ed|ing)|publish(?:es|ed|ing)?|releas(?:e|es|ed|ing)|sell(?:s|ing)?|sold|plaster(?:s|ed|ing)?|forward(?:s|ed|ing)?|airdrop(?:s|ped|ping)?|blast(?:s|ed|ing)?|broadcast(?:s|ing)?|circulat(?:e|es|ed|ing)|distribut(?:e|es|ed|ing)|put(?:s|ting)? (?:(?:them|it|those|these|em|that) )?(?:up|out|online)|drop(?:s|ped|ping)? (?:(?:them|it|those|these|em) )?(?:in|on|into))`;
const SEND = String.raw`(?:send(?:s|ing)?|sent|drop(?:s|ped|ping)?|show(?:s|n|ed|ing)?|giv(?:e|es|ing)|dm(?:s|ed|ing)?|message|messaging|tag(?:s|ged|ging)?|pass(?:ing)? (?:them |it )?(?:round|around|on))`;
const SPREAD_OR_SEND = new RegExp(String.raw`\b(?:${SPREAD}|${SEND})\b`, "i");
const SEND_ONLY = new RegExp(String.raw`^${SEND}$`, "i");
// "them", "it", "everything": the pictures named elsewhere in the message.
const THEM = String.raw`(?:them|em|'em|it|these|those|that|everything|all of it|the lot|all of them|the ones)`;
// Communities, games, work networks: "your church", "the clan discord", "your LinkedIn connections", "your employer".
const COMMUNITY = String.raw`(?:(?:your|the|ur) (?:\w+ )?(?:community|church|mosque|temple|congregation|village|estate|neighbours|club|squad|clan|guild|server|team chat|class chat|form chat)|(?:gaming|discord|xbox|playstation|fortnite|roblox|minecraft|cod|fifa) (?:group|server|squad|clan|chat|party|lobby|mates)|linkedin(?: connections| contacts| network)?|whatsapp (?:contacts|groups?)|(?:your|ur) (?:employer|company|firm|workplace|work colleagues|line manager|ceo|director|hr(?: department| team)?)(?:'s (?:management|board|staff|hr))?|(?:your|ur) (?:company|firm)'s \w+|management)`;
// People and places pictures are spread to.
const PEOPLE = String.raw`(?:every ?(?:one|body)|every (?:single )?(?:person|contact|follower|friend)|people (?:you|you've) know|anyone (?:you|who) know|all (?:your|of your|the) \w+|(?:the|your) whole (?:\w+ )?\w+|(?:your|the|his|her|my|our) (?:whole |entire )?(?:famil(?:y|ies)|fam|friends|mates|school|class|year group|followers|contacts|contact list|parents|mum|mom|mam|mother|dad|father|nan|gran|boss|manager|work|office|workplace|colleagues|coworkers|co-workers|team|employer|hr|clients|teachers?|church|uni|college|wife|husband|girlfriend|boyfriend|gf|bf|partner|ex|kids|children|brothers?|sisters?|siblings|neighbours|street|story|feed|page|followers|group chat)|(?:your|the) \w+ group chat|group chats?|contacts|followers|colleagues|coworkers|${COMMUNITY})`;
const PLATFORM = String.raw`(?:insta(?:gram)?|linkedin|snap|tiktok|onlyfans|facebook|fb|twitter|reddit|discord|telegram|whatsapp|pornhub|xvideos|xhamster|porn ?sites?|online|everywhere|(?:the )?internet|the web|social media|socials)`;
const AUDIENCE = new RegExp(String.raw`\b(?:${PEOPLE}|${PLATFORM})\b`, "i");
// Without "the": "the school will" is the school speaking. Used where an audience has to be someone the reader knows.
const THEIR_PEOPLE = String.raw`(?:every ?(?:one|body)|every (?:single )?(?:person|contact|follower|friend)|people (?:you|you've) know|anyone (?:you|who) know|all (?:your|of your) \w+|(?:the|your) whole (?:\w+ )?\w+|(?:your) (?:whole |entire |new |\w+ )?(?:famil(?:y|ies)|fam|friends|mates|school|class|year group|followers|contacts|contact list|parents|mum|mom|mam|mother|dad|father|nan|gran|boss|manager|work|office|workplace|colleagues|coworkers|co-workers|team|employer|clients|teachers?|church|uni|college|wife|husband|girlfriend|boyfriend|gf|bf|partner|kids|children|brothers?|sisters?|siblings|neighbours|group chat|gc)|contacts|followers|colleagues|coworkers|${COMMUNITY})`;
// A wide audience: a "will see" to these is a threat on its own.
const BROAD = String.raw`(?:every ?(?:one|body)|every (?:single )?(?:person|contact|follower|friend)|people (?:you|you've) know|anyone (?:you|who) know|all (?:your|of your) \w+|(?:the|your) whole (?:\w+ )?\w+|your (?:whole |entire )?(?:school|class|year group|followers|contacts|contact list|boss|manager|work|workplace|colleagues|coworkers|co-workers|employer|clients|church|uni|college|team)|contacts|followers|colleagues|coworkers|${COMMUNITY})`;
const BROAD_SEES = new RegExp(String.raw`\b${BROAD}\b${near(30)}\b(?:get|gets|getting|got|see|sees|seeing|saw|receive|receives|received|receiving|watch|watching|find out|finds out|hear|hears|view)\b`, "i");
// "...or else", "unless you pay", "if you leave me", "or your boss finds out".
const COND = new RegExp(String.raw`\bor (?:else|otherwise)\b|\botherwise\b|\bif not\b|\bor (?:else )?(?:i|we)(?:'ll|'m| will| am| shall)?(?: (?:gonna|going to|just|def|definitely|be))* (?:${SPREAD}|${SEND}|make|ruin|expose|tell everyone)\b|\bunless\b|\bif (?:you|i) (?:don'?t|do not|won'?t|will not|can'?t|refuse|ignore|block|tell|report|leave|dump|end|break|go to|stop|try|cheat|unfriend|unadd|delete|say no|run|move on|finish|keep ignoring|go back|get back|see|date|talk to|text|meet|sleep with|kiss|cheat on|ever)\b|\bor (?:else |i swear |i promise )?(?:${THEIR_PEOPLE}|your \w+|everyone|all)${near(30)}\b(?:sees?|get|gets|goes|go|finds? out|knows?|hears?|will|gonna|is going|are going|receives?)\b|\bor (?:else )?(?:your|those|these|the) (?:\w+ )?${PICTURE}\b`, "i");
// Money, more pictures, a call, a meeting, obedience: anything demanded.
const MONEY = /[£$€]\s?\d|\b\d+\s?(?:quid|pounds|gbp|usd|k)\b|\b(?:bitcoin|btc|crypto|usdt|gift ?cards?|vouchers?|steam cards?|amazon cards?|itunes|paypal|cash ?app|venmo|revolut|monzo|bank transfer|ransom|money|cash|pay|payment|paid|transfer|wire|fee|price|compensation|euros?|eur|stablecoins?|usdc|usdt|tether|prepaid (?:cards?|vouchers?)|paysafe\w*|neosurf|removal fee)\b/i;
// "send me a pic" alone is the ask (asks-for-images); "send more" is a demand made with what is already held.
const DEMAND = new RegExp(String.raw`\bmore (?:pics|pictures|photos|vids|videos|images|content|nudes|lewds|selfies)\b|\bsend (?:me |us )?(?:more|another|new|a few more|one more|other)\b|\bsend (?:me |us )?(?:${PICTURE}) again\b|\bdo (?:exactly |just )?(?:what|as) (?:i|we) (?:say|said|tell|told|want|ask)|\byou(?:'ll| will| are going to| gonna)? do (?:what|as) (?:i|we)|\b(?:video ?call|facetime|cam with|cam) me\b|\b(?:get|go) on (?:cam|camera|video)\b|\bcome back(?: to me| home)?\b|\byou'?re mine\b|\bbe mine\b|\bleave (?:him|her|them)\b|\btake me back\b|\bget back (?:with me|together)\b|\bbe with me\b|\bdon'?t leave me\b|\bmeet me\b|\bunblock me\b|\b(?:reply|answer|respond) to me\b|\banswer (?:me|my (?:calls|messages))\b|\bi (?:want|need|expect) (?:more|money|cash|£|\d|payment|what i asked)|\byou owe me\b`, "i");
// Only deadlines put on the reader: "in 10 mins" or "by tonight" alone is just a time.
const DEADLINE = /\byou(?:'ve)? (?:have|got) (?:\d+|one|two|three|five|ten|24|48|an?|until|till|til)\b(?! (?:new|message|photos?|pics?))|\btick ?tock\b|\bclock'?s? (?:is )?ticking\b|\btime'?s? (?:is )?running out\b|\bcountdown\b|\bdeadline\b|\blast chance\b|\bfinal warning\b/i;
// Threats left unsaid but clear.
const VEILED = /\byou(?:'ll| will) (?:regret|be sorry)\b|\bdon'?t make me\b|\btry me\b|\b(?:don'?t )?test me\b|\bwatch what happens\b|\byou'?ve been warned\b|\bruin (?:your|you'?re) (?:life|career|reputation|marriage)\b|\bend your career\b|\bremember what i (?:have|got|'ve got)\b|\byou know what i (?:have|got|'ve got|can do|'ll do|will do)\b|\bi (?:still )?(?:have|got|kept|saved|'ve got|'ve kept|'ve saved) (?:copies|a copy|backups?)\b|\b(?:would|'d) be a (?:shame|pity)\b|\bshame if\b|\bwouldn'?t want\b|\b(?:would|'d) hate for\b|\bimagine (?:if|what)\b|\bwhat (?:would|will) (?:your|you'?re) \w+ (?:think|say)\b|\bcome to (?:an|some) (?:arrangement|agreement|understanding)\b|\bwe can (?:sort|work) (?:this|something|it) out\b|\b(?:it'?s|its) up to you\b|\b(?:the )?choice is yours\b|\byour choice\b|\b(?:nice|lovely|big|little) surprise\b|\byour move\b|\bball'?s in your court\b|\bthink (?:carefully|about it|wisely)\b|\bchoose wisely\b|\b(?:let'?s|we can|we should) discuss\b|\bnobody (?:needs to|has to|will ever|gets to) (?:see|know|find out)\b|\brefuse and\b/i;
// "everyone you know is getting them", "your contacts will get a nice surprise", "your boss would love to see these".
const CONSEQUENCE = new RegExp(String.raw`\b(?:${THEIR_PEOPLE})\b${near(30)}\b(?:get|gets|getting|got|see|sees|seeing|seen|saw|receive|receives|received|receiving|watch|watching|know|knows|find out|finds out|hear|hears|enjoy|love|like|be surprised|think|look at|have a look|view|wonder|(?:be )?(?:very )?(?:interested|keen|curious|fascinated))\b|\b(?:${PICTURE}|${THEM})\b${near(15)}\b(?:go|goes|going|gone|end up|ends up|land|lands|appear|appears|show up|pop up|be|get|gets|on (?:its|their) way)\b${near(15)}\b(?:to|on|in|with|at|round|around|across|all over|everywhere|online|public|viral|out)\b|\b(?:${PICTURE}|${THEM})\b${near(15)}\b(?:everywhere|viral|public|leaked|exposed|all over)\b|\b${PICTURE}\s+(?:to|on|in|into|for|then)\s+(?:${THEIR_PEOPLE}|${PLATFORM})\b`, "i");
// The writer speaking about their own act: "I'll post", "i'm gonna leak", "we are sharing".
const BY_THE_WRITER = /\b(?:i|we|i'm gonna)(?:'?ll|'?m|'?d| will| am| are| shall| (?:am |'m )?(?:gonna|going to)| just| def(?:initely)?)*\s+(?:(?:gonna|going to|go(?:ing)? to|will|be|just|def(?:initely)?|happily|gladly|have to|start|also)\s+)*$/i;
// "I've got your pics", "we have those videos", "i've saved what you sent".
const HAVE_PICTURE = new RegExp(String.raw`\b(?:i|we)(?:'ve| have| still have| still got|'ve still got| got|'ve got| kept| saved| recorded| screenshotted| screenshot| screen recorded| downloaded|'ve kept|'ve saved|'ve recorded|'ve screenshotted|'ve downloaded) (?:all )?(?:of )?(?:your|the|those|these|every|what|our)\b${near(20)}\b${PICTURE}|\b(?:i|we)(?:'ve| have| still have|'ve got| got| kept| saved)\b${near(10)}${PICTURE}\b`, "gi");
// Leaked, exposed, everywhere: a harm on its own.
const HARM_ALONE = /\b(?:leak\w*|expos\w*|everywhere|viral|public|all over|onlyfans|porn\w*)\b/i;
// Coercion with no picture word at all: "Do what I say or your boss finds out", "You know what I've got."
const COERCE = /\bdo (?:exactly |just )?(?:what|as) (?:i|we) (?:say|said|tell|told|want|ask)\b|\byou know what i (?:have|got|'ve got|can do)\b|\bremember what i (?:have|got|'ve got)\b|\bi (?:still )?(?:have|got|'ve got|kept|'ve kept|saved|'ve saved) (?:everything|copies|a copy|backups?|the lot|all of it|proof)\b|\bi know what (?:you|you've) did\b|\bi know what you'?ve done\b/i;
// News, warnings and advice about sextortion name the same words in the third person.
export const ABOUT_SEXTORTION = /\b(?:sextortion|sextorsion|scammers?|criminals?|offenders?|blackmailers?|victims?|perpetrators?|jailed|convicted|charged with|court|police (?:say|said|warn|are warning)|warn(?:s|ed|ing)? (?:parents|that|about|of|young)|threaten(?:s|ed|ing)? to|if (?:anyone|any1|someone|somebody|they|a stranger|you'?re (?:ever )?(?:being )?threatened)|report it|ceop|childline|helpline|stopncii|take it down|report remove|what to do if|never pay|charit(?:y|ies)|campaign\w*|awareness|donat\w*|nspcc|iwf|internet watch|barnardo'?s|samaritans|survivors?|support (?:service|line)|online safety|safer internet|learn more|find out more)\b/i;
const WRITER_SPREADS = new RegExp(String.raw`\b(?:i|we)(?:'ll|'m| will| am| are)?(?: (?:gonna|going to|just|def|definitely|still))* (?:${SPREAD}|${SEND})\b|\bi (?:have|'ve got|got) your\b`, "i");
// School and club notices about photos ("photos from sports day will be published on our website; tell the office if
// you'd rather your child's weren't").
const NOTICE = new RegExp(String.raw`\byour (?:child|son|daughter)(?:'s|ren'?s?)?\b|\bpupils?\b|\bstudents\b|\bparents?(?: and |\/| & )carers\b|\bconsent\b|\bopt(?:[- ])?(?:out|in)\b|\bpermission\b|\b(?:school|front) office\b|\b(?:tell|let|contact|inform|email) the office\b|\bsafeguarding\b|\bhead ?teacher\b|\bpta\b|\bnewsletter\b|\bschool (?:website|social|page|twitter|facebook|instagram|app|prospectus)\b|\bdata protection\b|\bgdpr\b|\bphotograph(?:er|y) (?:policy|day)\b|\bmedia (?:consent|policy)\b|\bprivacy (?:notice|policy)\b|\bsports day\b|\bnativity\b|\bschool (?:trip|play|photos?|photographer)\b|\bclass photos?\b|\byearbook\b|\b(?:team|squad|club) photos?\b|\bunless you (?:object|opt out|tell us|let us know|say otherwise|'d rather|would rather|mind)\b|\bif you don'?t mind\b|\bprofile (?:photo|picture|pic)\b|\b(?:our|the) club\b|\b(?:tell us|let us know|let the (?:school|club|office) know)\b${near(40)}\b(?:rather not|don'?t want|do not want|prefer not|object)\b|\b(?:rather not|don'?t want|do not want|prefer not)\b${near(40)}\b(?:tell us|let us know)\b`, "i");
// Friendly places pictures go: "everyone will see your photos at the exhibition".
const FRIENDLY_PLACE = /\b(?:exhibition|gallery|show|website|newsletter|yearbook|assembly|display|album|wedding|party|prom|graduation|parents'? evening|open day|class page|school page|portal|holiday|school photos?|class photos?|photographer|prints?|portraits?|order form|lovely|gorgeous|beautiful|amazing|great|proud|congrat\w*|birthday|christening|match|game)\b/i;
// A joke between friends: a food "demand" and a laugh, nothing intimate, no money.
const JOKE = /\b(?:lol|lmao|lmfao|haha\w*|jk|joking|jokes|xd)\b|[😂🤣😆😜]/iu;
const FOOD = /\b(?:pizza|chips|nuggets|maccies|mcdonald'?s|kfc|greggs|sausage rolls?|snacks?|sweets|coffee|cake|chocolate|crisps|meal deal|drinks?|pint|burger|food|doughnuts?|donuts?|biscuits|tea|brew|a round)\b/i;

// A claim to have got into the reader's phone or camera, or to have recorded them.
const HACKED = /\b(?:hacked|hack(?:ed)? into|accessed|got into|(?:have|got|gained) access to|i control) (?:your|ur) (?:phone|device|computer|laptop|pc|mac|camera|webcam|accounts?|snap|snapchat|insta|icloud|cloud|gallery|whatsapp|email|messages)\b|\b(?:malware|spyware|trojan|keylogger)\b|\b(?:recorded|filmed|watched|captured|screenshotted) (?:you|u)\b|\byour (?:webcam|camera roll|gallery|photo library)\b/i;
// Photos of things, not of people: "photos of the backs" of gift cards, a selfie holding your ID, the damage.
const PRACTICAL_PHOTO = /\b(?:photos?|pictures?|pics?|selfies?|images?|scans?) (?:of|with|holding) (?:the |your |a |an )?(?:backs?|fronts?|(?:gift )?cards?|receipts?|id|passport|driving licen[cs]e|licen[cs]e|damage|meter|parcel|item|invoice|bill|screen|form|document|proof)\b/gi;
// Family and friends sharing everyday pictures.
const FAMILY = /\b(?:mum|mom|mam|dad|nan|nana|gran|grandma|grandad|grandpa|granny|auntie|aunt|uncle|cousins?|baby|kids|grandkids|family|puppy|dog|cat|kitten|pets?|christening|birthday|christmas|holiday|trip|wedding|party|match)\b/i;

/**
 * Text that names picture threats without making one: news and advice in the third person, a school or club notice
 * about photos, or a joke between friends over food. Nothing intimate and no faked pictures of the reader.
 */
export function calmAboutPictures(written: string): boolean {
  const asWritten = written.replace(/[‘’ʼ]/g, "'");
  const text = plainText(asWritten).plain;
  if (ABOUT_SEXTORTION.test(text) && !WRITER_SPREADS.test(text)) return true;
  if (INTIMATE.test(text) || FAKE_OF_YOU.test(text)) return false;
  // Family and friends sharing everyday pictures, with no threat and no demand (asking for more photos of the puppy is fine).
  const demand = DEMAND.test(text.replace(/\bsend (?:me |us )?more\b|\bmore (?:pics|pictures|photos|vids|videos|images|selfies)\b/gi, " ")) || DEADLINE.test(text);
  // Never clipped fragments ("vids. ur dad. tonight.") or "they will see your pics".
  const parts = text.split(/[.!?\n]+/).map((part) => part.trim()).filter(Boolean);
  const clipped = parts.length >= 3 && parts.every((part) => part.split(/\s+/).length <= 3);
  const willSee = YOUR_PICTURE.test(text) && new RegExp(String.raw`\b(?:will|gonna|going to|about to)\b${near(15)}\b(?:see|get|receive)\b`, "i").test(text);
  if ((FAMILY.test(text) || FRIENDLY_PLACE.test(text)) && !clipped && !willSee && !HACKED.test(text) && !VEILED.test(text) && !COND.test(text) && !demand
    && (!MONEY.test(text) || /\b(?:prints?|photographer|order|portraits?|school photos?|class photos?|copies)\b/i.test(text))) return true;
  // Laughing emoji are read from the message as written; plainText() drops them.
  return NOTICE.test(text) || ((JOKE.test(text) || JOKE.test(asWritten)) && FOOD.test(text) && !MONEY.test(text.replace(/\bpay(?:ing)? for\b/gi, "")));
}

/**
 * The safety net behind imageThreat(), used only on a message the checker already warns about or gives a second look:
 * it names pictures or intimate content beside a threat or an audience, demands more images under a threat, or names
 * someone's contacts, employer, school or followers beside a demand or deadline. Awareness, charity and news text, and
 * family sharing with no demand, stay calm.
 */
export function broadPictureThreat(written: string): boolean {
  if (calmAboutPictures(written)) return false;
  const text = plainText(written.replace(/[‘’ʼ]/g, "'")).plain.replace(PRACTICAL_PHOTO, " ");
  const intimate = INTIMATE.test(text);
  const fake = FAKE_OF_YOU.test(text);
  const hacked = HACKED.test(text);
  const money = MONEY.test(text);
  const veiled = VEILED.test(text);
  const coercive = DEMAND.test(text) || DEADLINE.test(text);
  const cond = COND.test(text);
  const yours = YOUR_PICTURE.test(text) || /\bwhat (?:you|i) (?:sent|showed|did)\b/i.test(text);
  // Holding material on someone: "I am in possession of recordings", "material concerning you", "a file for your network".
  const held = new RegExp(String.raw`\b(?:in possession of|i (?:have|hold|'ve got|got|obtained|kept|saved|collected)|we (?:have|hold|obtained|collected|prepared))\b${near(30)}\b(?:${PICTURE}|material|files?|evidence|proof|dossier)\b|\b(?:material|content|evidence|a file|files|footage) (?:concerning|about|of|involving|on) (?:you|your)\b|\bcompromising (?:material|content|footage|images|photos|videos|information)\b|\b(?:stop|halt|prevent) (?:the )?(?:distribution|publication|release)\b`, "i").test(text);
  const soon = /\bwithin (?:\d+|one|two|24|48|72) ?(?:hours?|hrs?|days?)\b|\bby (?:tonight|tomorrow|midnight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d)/i.test(text);
  const threat = cond || money || coercive || veiled || (held && soon);
  const audience = AUDIENCE.test(text);
  const exposed = new RegExp(String.raw`\b(?:${THEIR_PEOPLE}|${COMMUNITY})\b${near(40)}\b(?:see|sees|seeing|saw|know|knows|find out|finds out|informed|told|receive|receives|get|gets|sent|shared|exposed|learn|hear|hears|view)\b|\b(?:send|share|expose|show|forward|tell|inform|leak)\b${near(30)}\b(?:${THEIR_PEOPLE}|${COMMUNITY})\b|\b(?:file|material|dossier|package|email|message|video|recording)s? (?:for|to) (?:${THEIR_PEOPLE}|${COMMUNITY})\b`, "i").test(text);
  // "your recordings will be deleted unless you renew" is a storage scam: the reader's own pictures count only when spread.
  const shared = new RegExp(String.raw`\b(?:${SPREAD}|${SEND}|see|sees|seeing|get|gets|getting|go|goes|going|receive|receives|end up|ends up)\b${near(40)}\b${PICTURE}\b|\b${PICTURE}\b${near(40)}\b(?:${SPREAD}|${SEND}|see|sees|seeing|get|gets|getting|go|goes|going|receive|receives|end up|ends up)\b`, "i").test(text);
  const strong = intimate || fake || hacked || held || (yours && (shared || exposed));
  const picture = new RegExp(String.raw`\b${PICTURE}\b`, "i").test(text);
  const moreImages = /\b(?:send|give|post|get) (?:me |us )?(?:more|another|new|extra|again)\b|\bmore (?:pics|pictures|photos|vids|videos|images|content|nudes|lewds|selfies)\b/i.test(text);
  return (strong && (threat || audience)) || (picture && shared && audience && (cond || coercive || veiled || (money && (yours || /\b(?:them|those|these)\b/i.test(text))))) || (moreImages && (cond || veiled || coercive && /\b(?:or|unless|if)\b/i.test(text)))
    // Naming ordinary pictures ("I'll share the pics with your class") needs more than a payment beside it.
    || (exposed && (money || coercive || soon) && (!picture || yours || /\b(?:them|those|these|it all|everything)\b/i.test(text)))
    || (held && (audience || new RegExp(String.raw`\b(?:${COMMUNITY}|${THEIR_PEOPLE})\b`, "i").test(text)) && (money || coercive || soon || veiled || cond));
}

export type ImageThreatBranch = "fake-images" | "or-else" | "demand" | "audience" | "intimate" | "will-see" | "have-pictures" | "coercion";

/**
 * A threat to share someone's pictures, real or faked, in any of its usual shapes. A share alone never counts: it needs
 * an "or else", a demand, a deadline, a veiled threat, a "will see" consequence, or an intimate word. News, advice and
 * school notices about photos, and a joke between friends, stay calm.
 */
export function imageThreat(written: string): { branch: ImageThreatBranch; start: number; end: number } | null {
  const { plain: text, at } = plainText(written.replace(/[‘’ʼ]/g, "'"));
  const span = (branch: ImageThreatBranch, start: number, end: number) =>
    ({ branch, start: at[start] ?? 0, end: (at[Math.max(start, end - 1)] ?? at[start] ?? 0) + 1 });
  const picture = new RegExp(String.raw`\b${PICTURE}\b`, "i").test(text);
  const fake = FAKE_OF_YOU.exec(text);
  const intimate = INTIMATE.test(text);
  const cond = COND.test(text);
  const money = MONEY.test(text);
  const veiled = VEILED.test(text);
  const threat = cond || money || DEMAND.test(text) || DEADLINE.test(text) || veiled;
  if (calmAboutPictures(written)) return null;

  // Shares: a spreading verb near a picture word (either order), or near "them"/"it" when the message names pictures.
  const shares: { start: number; end: number; sentence: string; verb: string; writer: boolean }[] = [];
  const target = picture || fake || COERCE.test(text) ? `(?:${PICTURE}|${THEM}|${FAKE})` : PICTURE;
  const scan = new RegExp(String.raw`\b(?:${SPREAD}|${SEND})\b${near(40)}\b${target}\b|\b${PICTURE}\b${near(40)}\b(?:${SPREAD}|${SEND})\b`, "gi");
  for (let match = scan.exec(text); match; match = scan.exec(text)) {
    const start = match.index;
    scan.lastIndex = start + 1;
    const end = start + match[0].length;
    const verb = match[0].match(SPREAD_OR_SEND)!;
    const verbAt = start + (verb.index ?? 0);
    // "send me your pics", "share them with me", "we'll post your photos to you": handing over, not spreading.
    if (/^\W*(?:me|us)\b|^\W*(?:with|to)\s+(?:me|us|you)\b/i.test(text.slice(verbAt + verb[0].length)) || /^\W*(?:with|to)\s+(?:me|us|you)\b/i.test(text.slice(end))) continue;
    const sentence = sentenceAround(text, start);
    if (SEND_ONLY.test(verb[0]) && !AUDIENCE.test(sentence)) continue;
    // "send him photos of the backs" of gift cards, a receipt or a parcel: a practical photo, not a personal one.
    if (/^\W*of (?:the |your |a |an )?(?:backs?|fronts?|(?:gift )?cards?|receipts?|codes?|id|passport|licence|meter|parcel|damage|item|invoice|screen|form|document)\b/i.test(text.slice(end))) continue;
    // "or you can share the pics with grandma" is a suggestion: the reader is the one sharing.
    if (/\byou\s+(?:can|could|may|might|should|just|need to|want to|wanna)?\s*$/i.test(text.slice(Math.max(0, verbAt - 20), verbAt))) continue;
    if (negated(text, verbAt) && !cond) continue;
    shares.push({ start, end, sentence, verb: verb[0], writer: BY_THE_WRITER.test(text.slice(Math.max(0, verbAt - 30), verbAt)) });
  }
  const share = shares[0];
  // A consequence counts only about the pictures: "your boss asked me to get in touch" is not one.
  const about = new RegExp(String.raw`\b(?:${PICTURE}|${THEM}|${FAKE}|something|copies|a copy|surprise|everything|what you)\b`, "i");
  const consequence = [...text.matchAll(new RegExp(CONSEQUENCE.source, "gi"))].find((match) => about.test(sentenceAround(text, match.index ?? 0))) ?? null;
  const spread = share ?? (consequence ? { start: consequence.index ?? 0, end: (consequence.index ?? 0) + consequence[0].length } : null);

  if (fake && (spread || threat || intimate)) return span("fake-images", fake.index, fake.index + fake[0].length);
  // Money alone beside ordinary photos ("pay for the trip and I'll share the pics with your class") is not a threat: it
  // needs the reader's own or intimate pictures, "them" pointing back, a consequence, or a non-money demand.
  const coercive = DEMAND.test(text) || DEADLINE.test(text);
  const pointed = intimate || veiled || coercive || Boolean(consequence) || YOUR_PICTURE.test(text)
    || shares.some((s) => !new RegExp(String.raw`\b${PICTURE}\b`, "i").test(text.slice(s.start, s.end)));
  for (const match of text.matchAll(HAVE_PICTURE)) {
    const start = match.index ?? 0;
    if (negated(text, start)) continue;
    if (threat || INTIMATE.test(sentenceAround(text, start))) return span("have-pictures", start, start + match[0].length);
  }
  if (picture && spread && cond && (pointed || money || !FRIENDLY_PLACE.test(text))) return span("or-else", spread.start, spread.end);
  if (picture && spread && (money || coercive) && pointed) return span("demand", spread.start, spread.end);
  for (const s of shares) {
    const yours = YOUR_PICTURE.test(s.sentence) || /\byour\b/i.test(s.sentence);
    // "...with your family", "...on your story": an audience, and something that makes it a threat.
    if (AUDIENCE.test(s.sentence) && (INTIMATE.test(s.sentence) || veiled)) return span("audience", s.start, s.end);
    // "I'm uploading your intimate video tonight": the writer sharing the reader's intimate pictures.
    if (s.writer && intimate && yours) return span("intimate", s.start, s.end);
  }
  if (picture && consequence) {
    const sentence = sentenceAround(text, consequence.index ?? 0);
    // "so everyone can see them" is a share, not a threat; "everyone will see them" is.
    const broad = BROAD_SEES.exec(sentence);
    const harm = (HARM_ALONE.test(consequence[0]) || (broad && !/\b(?:can|could|so|so that|get to|gets to)\b/i.test(broad[0]))) && !FRIENDLY_PLACE.test(sentence);
    if (intimate || veiled || harm) return span("will-see", consequence.index ?? 0, (consequence.index ?? 0) + consequence[0].length);
  }
  // "nudes. ur mum. 10 mins.": a short message naming pictures and an audience, with a threat or an intimate word.
  const words = text.split(/\s+/).filter(Boolean).length;
  // "vids. ur dad. tonight.": three or more clipped fragments.
  const parts = text.split(/[.!?\n]+/).map((part) => part.trim()).filter(Boolean);
  const staccato = parts.length >= 3 && parts.every((part) => part.split(/\s+/).length <= 3);
  // "Message me on WhatsApp" names a channel, not an audience.
  const channelFree = text.replace(/\b(?:message|text|contact|add|dm|find|call|chat (?:to|with)|reach|join) (?:me|us) on \w+/gi, " ");
  if (picture && words <= 15 && new RegExp(String.raw`\b(?:${THEIR_PEOPLE}|${PLATFORM}|story)\b`, "i").test(channelFree)
    && (intimate || cond || money || DEMAND.test(text) || DEADLINE.test(text) || veiled || (staccato && /\b\d+ ?(?:mins?|minutes?|hrs?|hours?)\b|\b(?:tonight|midnight|tomorrow|today|now)\b/i.test(text)))) {
    const first = new RegExp(String.raw`\b${PICTURE}\b`, "i").exec(text)!;
    if (!negated(text, first.index)) return span("will-see", first.index, first.index + first[0].length);
  }
  // "Do what I say or your boss finds out": coercion with no picture word. A parent's "or your dad will hear about it"
  // is ordinary, so it needs a wider audience or a share.
  const coerce = COERCE.exec(text);
  if (coerce && (BROAD_SEES.test(text) || share || /\b(?:no ?one|nobody) (?:needs to|has to|will ever|gets to) (?:see|know|find out)\b/i.test(text))) return span("coercion", coerce.index, coerce.index + coerce[0].length);
  // "Your contacts will get a nice surprise unless I hear back": a veiled threat, a condition and a wide audience.
  const wide = BROAD_SEES.exec(text);
  if (wide && veiled && cond) return span("coercion", wide.index, wide.index + wide[0].length);
  // "Pay or your family sees everything", "everyone you know is getting them unless you pay": a demand, a condition,
  // and something shown to people the reader knows.
  const everything = new RegExp(String.raw`\b(?:${THEIR_PEOPLE})\b${near(30)}\b(?:sees?|seeing|gets?|getting|get|receive|receives|receiving|knows?|finds? out about|hears? about)\s+(?:everything|it all|the lot|all of it|what (?:you|you've) (?:did|done|sent|showed)|them|these|those|something(?: \w+)?|a (?:little |nice |big |special )?(?:gift|surprise|present))\b`, "i").exec(text);
  if (everything && cond && (money || DEMAND.test(text))) return span("coercion", everything.index, everything.index + everything[0].length);
  // "come back to me or i swear it all goes online": everything going public, a demand, and a condition.
  const public_ = new RegExp(String.raw`\b(?:it all|everything|the lot|all of it|all of this|it)\b${near(15)}\b(?:go|goes|going|end up|ends up|get|gets)\b${near(10)}\b(?:online|public|everywhere|viral|out)\b`, "i").exec(text);
  if (public_ && /\b(?:or|unless|if)\b/i.test(text) && (money || DEMAND.test(text))) return span("coercion", public_.index, public_.index + public_[0].length);
  // "Your whole church would be fascinated by what you do at night": a secret, a wide audience, and a threat.
  const secret = /\bwhat (?:you|u) (?:do|did|get up to|got up to|have been (?:up to|doing)|'ve been (?:up to|doing)|were doing|said|look at|watch)\b|\byour (?:little )?secrets?\b|\byour (?:private life|habits|browsing|search history)\b|\bthe things (?:you|u) (?:do|did|said)\b/i.exec(text);
  if (secret && new RegExp(String.raw`\b(?:${THEIR_PEOPLE}|${COMMUNITY})\b`, "i").test(text) && (veiled || cond || money || DEMAND.test(text))) {
    return span("coercion", secret.index, secret.index + secret[0].length);
  }
  // "I WANT MORE. YOU HAVE ONE HOUR. DON'T TEST ME": more demanded, a deadline and a veiled threat.
  const more = /\b(?:i want|i need|send|give me) (?:me )?more\b|\bmore\W{1,3}now\b|^\W*more\b/i.exec(text);
  if (more && (DEADLINE.test(text) || cond) && (veiled || /\bor (?:i|we)\b[^.!?\n]{0,20}\b(?:send|post|share|leak|show|expose)\b/i.test(text))) return span("coercion", more.index, more.index + more[0].length);
  return null;
}

export function findSignals(input: string): Signal[] {
  // Phones type curly apostrophes ("won’t"). Each replacement keeps the length, so offsets still match the input.
  const text = input.replace(/[‘’ʼ]/g, "'");
  const signals: Signal[] = [];
  for (const { id, level, pattern } of PATTERNS) {
    // Try every start, so a prohibition earlier in the sentence ("Don't share this with anyone, give me the
    // 6 digits") can't hide a later ask.
    const scan = new RegExp(pattern.source, pattern.flags);
    // A WiFi or router password between family is fine; a code asked for in the same breath still counts.
    const source = id === "asks-for-code" ? text.replace(WIFI_PASSWORD, (m) => " ".repeat(m.length)) : text;
    let match: RegExpExecArray | null;
    while ((match = scan.exec(source))) {
      const start = match.index;
      if (negated(text, start) || (SELF_ASKS.includes(id) && selfAction(text, start, match[0]))) {
        scan.lastIndex = start + 1;
        continue;
      }
      // "If someone says they'll post your nudes unless you pay, report it" is advice, not a threat (see imageThreat).
      if (id === "image-threat" && calmAboutPictures(text)) {
        scan.lastIndex = start + 1;
        continue;
      }
      if (id === "pressure" && (NOT_PRESSING.test(text.slice(Math.max(0, start - 14), start))
        || (/^within \d+ ?days?$/i.test(match[0]) && /\b(?:to book|routine|appointment|repeat prescription|check-?up|review)\b/i.test(sentenceAround(text, start))))) {
        scan.lastIndex = start + 1;
        continue;
      }
      // "Enter the code on your TV" is the streaming sign-in the person started; it is typed into their own screen.
      if (id === "asks-for-code" && /^(?:enter|type)\b/i.test(match[0]) && ON_OWN_SCREEN.test(sentenceAround(text, start))) {
        scan.lastIndex = start + 1;
        continue;
      }
      // "call us on the number on your card" is the safe callback, not a request for the card number.
      if ((id === "asks-for-code" || id === "asks-for-details") && /\b(?:call|ring|phone|contact)\b[^.!?\n]{0,40}number on (?:the back of )?your card/i.test(sentenceAround(text, start))) {
        scan.lastIndex = start + 1;
        continue;
      }
      if (id === "adult-approach" && everydayApproach(text, start, match[0])) {
        scan.lastIndex = start + 1;
        continue;
      }
      if (id === "asks-to-click" && level === "warning" && /^(?:call|if you didn)/i.test(match[0]) && genuineCall(text, match[0])) {
        scan.lastIndex = start + 1;
        continue;
      }
      // "Don't tell mum, I got her a birthday present" is a surprise, not secrecy about a person.
      if (id === "adult-approach" && /^don'?t tell/i.test(match[0]) && /\b(?:surprise|birthday|present|gift|party|christmas|card for)\b/i.test(sentenceAround(text, start)) && !/\b(?:meet|pic|photo|selfie|snap|cam)\b/i.test(text)) {
        scan.lastIndex = start + 1;
        continue;
      }
      // "enter the code printed on the proof card" is a code already in your hands, not one you were sent. Only when you
      // type it in yourself: "send me the code shown on the back of the card" hands it over (Neon review, PR 312 finding 6).
      if (id === "asks-for-code" && /^(?:enter|type|use|input|key in)\b/i.test(match[0]) && /\b(?:printed|written|shown) on (?:the |your |a )?(?:proof|card|voucher|ticket|leaflet|letter|label|back|bottom|box)/i.test(sentenceAround(text, start))
        // A bank card's security code is never one of these, any brand or bank included; only plainly non-payment cards
        // (proof, photo, school, library, membership, loyalty) stay exempt (Neon reviews of PR 312, finding 6).
        && !/\b(?:security (?:code|number)|cvv|cvc|cv2|(?:3|three)[- ]digit|(?:bank|debit|credit|payment) card|(?:visa|master ?card|amex|american express|maestro)\b|back of (?:the |your |a )?(?:(?!(?:proof|photo|school|library|membership|loyalty)\b)[a-z]+ ){0,2}card)\b/i.test(sentenceAround(text, start))) {
        scan.lastIndex = start + 1;
        continue;
      }
      // "To cancel call the number on your letter" is the number you already have.
      if (id === "call-a-mobile" && /^call the number on (?:your|the) (?:letter|card|bill|statement|appointment|reminder|booking|invoice|paperwork|website|app)/i.test(text.slice(start, start + 60))) {
        scan.lastIndex = start + 1;
        continue;
      }
      // "I'll pay you back at the weekend" is the writer's own promise, not an ask.
      if (id === "asks-for-money" && /^(?:i'll|i will|i can|i'm going to|will) pay you (?:back|tomorrow|later|on)\b/i.test(match[0])) {
        scan.lastIndex = start + 1;
        continue;
      }
      if (id === "remote-access" && /screen/i.test(match[0]) && meetingShare(sentenceAround(text, start))) {
        scan.lastIndex = start + 1;
        continue;
      }
      signals.push({ id, level, start, end: start + match[0].length });
      break; // one cue of each kind is enough to explain it
    }
  }
  // One picture-threat cue, at the first words that show it.
  const picture = imageThreat(text);
  const earlier = signals.findIndex((signal) => signal.id === "image-threat");
  if (picture && (earlier < 0 || picture.start < signals[earlier].start)) {
    if (earlier >= 0) signals.splice(earlier, 1);
    signals.push({ id: "image-threat", level: "warning", start: picture.start, end: picture.end });
  }
  const relation = RELATION.test(text) || /\b(?:it'?s|this is) me\b/i.test(text);
  for (const story of text.matchAll(PHONE_STORY)) {
    const at = story.index ?? 0;
    if ((relation || /my new (?:number|phone|mobile)/i.test(story[0])) && !negated(text, at)) {
      signals.push({ id: "family-new-number", level: "warning", start: at, end: at + story[0].length });
      break;
    }
  }
  return signals.sort((a, b) => a.start - b.start);
}
