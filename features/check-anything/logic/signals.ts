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
// A transfer instruction can be just an amount, source and destination, without a verb.
const PAYEE_TRANSFER = String.raw`[£$€]\s?\d[\d,.]*\s+from\s+(?:[\w-]+\s+){1,5}(?:to|into)\s+(?:(?:a|the|this|that|my|your|new)\s+){0,2}(?:payee|recipient|account number)\b`;
const CODE = String.raw`(?:(?:one[- ]time |verification |security |login |log-in |sign-in |access |authori[sz]ation |confirmation |6[- ]digit |six[- ]digit |whatsapp |text )?(?:code|passcode|password|pin|otp)s?\b|\d digits|digits on the back|(?:\d|four|five|six|eight)[- ]digit (?:number|code|pin)s?|(?:long )?number on (?:the back of )?your card|numbers? (?:in|from) the (?:text|message|sms)|session (?:number|code|id))`;
const DETAILS = String.raw`(?:card (?:number|details|info(?:rmation)?)|direct debit (?:details|info(?:rmation)?)|(?:bank|account|payment|billing|banking|personal|login|log-in|sign-in|security) (?:details|info(?:rmation)?)|your (?:details|information|identity|account|bank account|address|card|payment)|date of birth|cvv|security number|expiry(?: date)?|sort code|account number|national insurance)`;
const ACT = String.raw`(?:confirm|verify|update|enter|provide|submit|re-?enter|fill in|send|give|share|type|re-?validate|re-?activate|unlock|unblock|restore|secure|reply with|text (?:us |me )?back|tell (?:us|me))`;

const PATTERNS: { id: Exclude<SignalId, "family-new-number">; level: SignalLevel; pattern: RegExp }[] = [
  { id: "asks-for-money", level: "warning", pattern: new RegExp(String.raw`\b${MONEY_VERB}\b${near(40)}${MONEY_OBJECT}|${PAYEE_TRANSFER}|\b(?:i'?ll|will|can) pay (?:you|u) back\b|\b(?:need|needs|needed) (?:some |a bit of |a little )?(?:money|cash|£\s?\d)|\bpay (?:now|today|it|this|here|by card|by|the|a|£)\b|\b(?:small |)(?:deposit|fee|payment|charge) (?:is |will be )?(?:required|needed)\b|£\s?\d[\d,.]*${near(20)}\b(?:is|are) (?:now )?(?:due|overdue|outstanding|owed)\b|\b(?:rent|bill|fee|invoice|balance|subs|deposit|payment)\b${near(25)}\b(?:is|are) (?:now )?(?:due|overdue|outstanding)\b|\b(?:subs|fees?|rent|deposit)\b${near(25)}\b(?:are|is) £\s?\d|\bsend (?:it )?back the\b|\b(?:transfer|send|lend|wire) (?:me|us) (?:£\s?)?\d+|\b(?:need|needs|needed|have|has|got) (?:you )?to (?:pay|send|transfer|put in|be paid)\b|\bmust (?:pay|be paid)\b|\b(?:needs|need) (?:paying|settling|sorting|covering)\b|\bpay(?:ing)? (?:within|online|via|for|to|here)\b|\bby paying\b|\bfailure to pay\b|\bunless (?:£\s?\d|the (?:fee|charge|payment)|payment)|\b(?:processing|admin(?:istration)?|release|transport|insurance|holding|upfront|up-front|arrangement|activation|handling|clearance|courier|transfer|registration|joining) (?:fee|cost|charge|deposit)\b|\bfee of £\s?\d|\bput £\s?\d|\bpay you back\b|(?<=[£$€]\s?\d[\d,.]*\b[^]{0,60}?)\b(?:send|transfer|wire) (?:it|that|this) (?:across|over)\b|(?<=(?:[£$€]\s?\d|(?<![\d:.])(?<!\b(?:page|p|before|at|by|after|until|room|flat|no|number|year|in|since|for the) )\b(?!(?:19|20)\d\d\b)\d{2,}\b(?![:.]\d| ?(?:am|pm|th|st|nd|rd|%))|\bhundred\b|\bgrand\b|\bthousand\b)[^.!?\n]{0,25}?)\b(?:send|transfer|wire) (?:it|that|this) (?:across|over)\b|\b(?:send|transfer|wire) (?:it|that|this) (?:across|over)\b(?=[^.!?\n]{0,25}?(?:[£$€]\s?\d|(?<![\d:.])(?<!\b(?:page|p|before|at|by|after|until|room|flat|no|number|year|in|since|for the) )\b(?!(?:19|20)\d\d\b)\d{2,}\b(?![:.]\d| ?(?:am|pm|th|st|nd|rd|%))|\bhundred\b|\bgrand\b|\bthousand\b))|\b(?:send|transfer|move|pay|wire|put)\b[^.!?\n]{0,30}\bto (?:this|that|a|my|his|her|their|our|the)(?: (?:new|other|safe|friend'?s|mate'?s|cousin'?s|landlord'?s|flatmate'?s))? (?:bank )?account\b|\breceive (?:a |the )?(?:payment|money|funds) (?:on my behalf|for me)\b|\buse your (?:bank )?account\b|\bkeep \d+%|\bhelp (?:me )?(?:with )?pay(?:ing)?\b|\bsettle (?:your|the) (?:account|bill|balance|arrears)\b|\b(?:start|invest|deposit) (?:with )?(?:as little as |just |only )?£\s?\d|\b(?:order|buy|get|book)\b${near(30)}\bfor £\s?\d`, "gi") },
  { id: "asks-for-code", level: "warning", pattern: new RegExp(String.raw`\b(?:send|share|tell|give|read|forward|reply with|text|confirm|enter|provide|pass on|repeat)\b${near(40)}${CODE}|\b${CODE}${near(30)}\b(?:we|i) (?:just )?(?:sent|texted)|\bread (?:it|them) (?:back|out)\b|\bsent my ${CODE}|\b${CODE}${near(60)}\b(?:send|forward|pass|read|text|give) (?:it|them|that) (?:back|on|over|to me)|\b(?:code|number) (?:i'?ve |i have |we'?ve )?(?:just )?(?:sent|texted) (?:you|to you)${near(30)}\b(?:back|to me)\b|\bthe code [a-z]+ sends you\b|\bwhat(?:'s| is)\b${near(40)}\b(?:(?:\d|four|six|eight)[- ]digit |verification |security |one[- ]time |login |log-in |sign-in )(?:code|number|pin)\b|\bwhat(?:'s| is)\b${near(40)}${CODE}${near(40)}(?:\b(?:sent|texted|came through|just come|just got)\b|\bfrom (?:your|the) (?:bank|app|banking app)\b)|\b(?:pop|put|stick|type)\b${near(20)}\b(?:\d|four|six|eight) (?:numbers|digits)\b`, "gi") },
  { id: "asks-for-details", level: "warning", pattern: new RegExp(String.raw`\bwhat(?:'s| is| are) (?:your|the)\b[^.!?\n]{0,30}?\b(?:(?:long )?card (?:number|details)|long number on (?:the back of )?(?:your|the) card|bank (?:card )?details|sort code|account number|cvv|security number|online banking (?:password|details)|banking password|card pin|pin(?: number)?)\b(?! (?:for|to) (?:the )?(?:bike|lock|door|gate|garage|locker|padlock|safe))|\b${ACT}\b${near(40)}${DETAILS}|\b(?:send|share) (?:me )?(?:a )?(?:pic|photo|picture) of your (?:bank )?card|\bconfirm (?:it'?s|that it'?s) you\b|\benter your (?:roblox |steam |apple |)?(?:username|password)|\b(?:with|using|by entering|by giving|by providing) (?:your |the )?(?:card|bank|account|banking|payment|billing|login|personal)(?: card)? (?:details|number|info(?:rmation)?)\b|\bhave your (?:bank |debit |credit )?(?:card|pin|card and pin|card details|bank details)(?: and (?:pin|card|details))? (?:ready|to hand|handy)\b|\b(?:send|give|tell) (?:us|me) your (?:policy|account|card|customer|reference) number\b`, "gi") },
  { id: "asks-to-log-in-or-pay-by-link", level: "warning", pattern: new RegExp(String.raw`\b(?:log ?in|sign ?in|login)\b(?! (?:through|via|in|using) (?:our|the|your) (?:app|official))${near(30)}(?:link|here|below|using|at|to (?:claim|secure|restore|unlock|increase|keep|confirm|verify))|\b(?:click|tap|open|visit|follow|go to|use)\b${near(25)}(?:link|here|below|website|page|url)${near(40)}\b(?:pay|claim|verify|confirm|update|log ?in|sign ?in|unlock|restore|reschedule|book|apply|renew|cancel|secure|submit|enter|fill in|receive)\b|\b(?:pay|claim|verify|confirm|update|unlock|restore|reschedule|renew|cancel|apply|book|appeal|upgrade|submit)\b${near(50)}\b(?:here|at|via|below|link|now:|today:)\s*(?::|https?:|www\.|[a-z0-9-]+\.[a-z]{2,})|\breply\b${near(20)}\b(?:then|and|to)\b${near(15)}\b(?:re-?open|open|receive|get|activate|enable)\b${near(20)}\b(?:link|message)\b|\bre-?open this (?:message|text)\b|\bclick the link to (?:receive|accept|get|claim)\b`, "gi") },
  { id: "remote-access", level: "warning", pattern: /\b(?:anydesk|teamviewer|quick ?support|rustdesk|ultraviewer|logmein|supremo|screenconnect|zoho assist|splashtop|getscreen|remote (?:support|desktop|access) (?:app|tool|software))\b|\b(?:share|sharing) (?:your |the )?screen (?:with (?:me|us|him|them|our)|so (?:i|we) can (?:see|help|fix|check))\b|\b(?:give|hand) (?:me|us|him|them) (?:control|access|remote access) (?:of|to) your (?:computer|laptop|pc|phone|device|machine|screen|mobile|ipad|iphone|mac|macbook|tablet|bank(?:ing)?|online banking|bank account|banking app)\b|\b(?:hop|jump) on (?:to )?your (?:screen|computer|laptop|pc|phone|ipad|iphone|mac|macbook|tablet)\b|\bget on (?:to )?your screen\b|\b(?:accept|approve|(?:tap|click|press|hit) (?:on )?(?:allow|accept|approve|ok|yes))\b(?: (?:the |this |that )?(?:request|connection|prompt|invitation|invite|pop-?up|box|message))?[^.!?\n]{0,40}\b(?:pops? up|pop-?up|on your screen|appears|see your screen)\b|\b(?:take|have|get|give (?:me|us)) (?:control|remote control) of your (?:screen|computer|laptop|pc|phone|device|machine|ipad|iphone|mac|macbook|tablet)\b|\blet (?:me|us|him|her|them) (?:get|go|log) (?:on|onto|in|into) your (?:computer|laptop|pc|machine|device|phone)\b|\b(?:install|put|download|add)\b (?:the |a |an |our |this )?(?:security|support|protection|remote|banking security) app\b|\b(?:fix|remove|repair) it remotely\b|\bfollow my instructions\b|\b(?:let|allow) (?:me|us|him|her|them|our [a-z]+|the [a-z]+)(?: to)? (?:log ?(?:onto|on to|into|in to)|get (?:onto|into)|access|connect to) your (?:computer|laptop|pc|machine|device|phone)\b|\bput (?:the |this |an |our )?(?:[a-z]+ )?(?:app|software|program) (?:i|we)(?:'ve| have)? (?:just )?(?:sent|texted|gave|emailed)\b|\b(?:download|install|open) (?:the |this |a |an )?(?:[a-z]+ )?(?:app|software|program|tool) (?:i|we)(?:'ve| have)? (?:just )?(?:sent|texted|gave|emailed|send|text)\b|\b(?:download|install|put)\b (?:the |this |a |an |our )?(?:[a-z]+ )?(?:app|software|program|tool)\b[^.!?\n]{0,40}\bso (?:we|i|he|she|they|(?:our|the|an?) [a-z]+) can (?:check|access|see|fix|connect|look|help|sort|get)\b|\binstall (?:the |a |our )?(?:security|support|protection|remote) app\b|\b(?:switch on|turn on|go to|sit at) your (?:computer|laptop|pc)\b|\b(?:connect|log ?in|get) (?:to|into|onto) (?:it|your (?:computer|laptop|pc|device|router))\b[^.!?\n]{0,30}\b(?:clean|fix|check|remove|stop|repair)|\b(?:download|install) (?:the |this |a |an )?(?:program|app|software|tool) (?:i|we) (?:tell|give|send)|\bwebsite i (?:give|send|tell)|\b(?:access|connect) to your (?:computer|laptop|pc|phone|device)\b|\b(?:download|install) (?:an |the |this |our )?(?:app|software|program)\b[^.!?\n]{0,40}\b(?:engineer|support|technician|help you|fix)/gi },
  { id: "safe-account", level: "warning", pattern: /\b(?:safe|secure|holding|protected) account\b|\bprotect your (?:money|savings|funds)\b|\bmove (?:your|the|all your) (?:money|savings|funds)\b|\bcourier\b[^.!?\n]{0,30}\b(?:collect|pick up|come)\b|\b(?:put|write|seal)\b[^.!?\n]{0,40}\byour pin\b|\bhand (?:over )?your (?:card|cash)\b|\bwithdraw [^.!?\n]{0,30}cash\b|\bsecure your (?:money|savings|funds|cash)\b|\b(?:new |protected |safe |secure )?account (?:in your name|we (?:give|provide|send))\b|\bto protect your (?:money|savings|funds)\b|\bcheck the (?:notes|cash) for\b/gi },
  { id: "changed-bank-details", level: "warning", pattern: /\b(?:bank|account|bank details|payment details)(?: has| have| is)? (?:changed|changing)\b|\b(?:our|my) (?:usual|old) (?:account|one|bank) (?:has|is|isn'?t)\b|\bnew (?:bank )?account(?: details)?\b|\b(?:to|into|in) the account (?:below|above|details below)\b|\bsort code:? ?\d{2}[- ]?\d{2}[- ]?\d{2}\b|\bnot the old ones?\b|\binstead of the (?:old|usual)\b/gi },
  { id: "call-a-mobile", level: "warning", pattern: new RegExp(String.raw`\b(?:call|ring|phone|contact|text|whatsapp)\b${near(40)}\+?(?:44\s?7|07)\d{3}\s?\d{3}\s?\d{3}\b|\b(?:call|ring|phone) (?:the|this) number (?:in|on|below|above|provided|given|we gave)\b(?! the back| your (?:bank |debit |credit )?card\b)`, "gi") },
  { id: "account-threat", level: "check", pattern: /\b(?:account|card|profile|page|licen[cs]e|subscription|membership|service|contract|insurance|internet|mailbox)\b[^.!?\n]{0,30}\b(?:suspended|locked|limited|restricted|closed|frozen|compromised|on hold|disabled|deleted|deactivated|expired?|cancell?ed|cut off|disconnected|reported|stopped|blocked|overdue|hacked|infected)\b|\bfraudulent (?:activity|transactions?|payments?|use)\b|\b(?:enforcement|bailiff) (?:action|agents?|officers?)\b|\bdebt collect|\bwarrant\b|\btax discrepancy\b|\b(?:unable|could not|couldn'?t) (?:to )?(?:take|process|collect) (?:your |the )?(?:last |latest )?payment\b|\bpayment (?:issue|problem)\b|\bcould not be paid\b|\bwas unsuccessful\b|\bcut(?:ting)? (?:off )?your (?:broadband|internet|service|phone|line|power|electricity|gas)\b|\bcutting off\b|\b(?:error|warning) reports\b|\busing your (?:internet|connection|wifi)\b|\b(?:unusual|suspicious) (?:activity|sign-?in|log-?in|transactions?|payment)\b|\b(?:payment|direct debit) (?:has )?(?:failed|declined|was unsuccessful|bounced)\b|\bfailed payment\b|\barrest warrant\b|\b(?:prosecution|legal action|bailiffs|court action)\b|\bhas a virus\b|\bnew (?:device|payee)\b[^.!?\n]{0,40}\b(?:registered|added)\b|\bstorage is full\b|\balmost full\b|\b(?:has been|was|were|have been) charged\b|\bpassword (?:will )?expires?\b/gi },
  { id: "too-good-to-be-true", level: "check", pattern: /\bguaranteed (?:returns?|profits?|income)\b|\bdouble your money\b|\bearn £?\d[\d,]* (?:a|per) (?:day|week|hour)\b|\binvestment (?:opportunity|platform)\b|\btrading platform\b|\b(?:selected|chosen) (?:to receive|for)\b|\bfree (?:robux|v-?bucks|iphone|gift)\b|\b(?:loyalty )?(?:discount|bonus|voucher|grant|rebate|reward|compensation)\b[^.!?\n]{0,30}\b(?:claim|ready|waiting|receive|apply|selected|eligible)\b|\b(?:claim|receive) (?:your |the |a )?(?:£\s?\d[\d,]*|voucher|bonus|grant|rebate|reward|payment)|\bgifted\b|\byou (?:are|'re) (?:eligible|entitled)\b|\bsimple (?:online )?tasks?\b|\bliking videos\b|\bwork(?:ing)? from home\b[^.!?\n]{0,30}£|\bno experience (?:needed|required|necessary)\b|£\s?\d[\d,]*(?:\s?(?:-|–|to)\s?£?\d[\d,]*)? (?:a|per) (?:day|hour|week)\b|\brisk[- ]free\b|\b\d+(?:\.\d+)?% (?:every|a|per) (?:day|week)\b|\b(?:turns?|turned|grow|grew) £\s?\d[\d,]* into £|\byou'?ll (?:have|get|see|make|earn) £\s?\d|\bmade me £|\bworth £\s?\d|\bwe owe you\b|\boverpayment\b|\bcan (?:recover|get back) (?:the |your )?(?:money|funds)\b|\bunlock (?:up to )?\d+% (?:of )?(?:your )?(?:pension)?|\brelease (?:your |the )?pension\b|\binheritance\b|\brepay you (?:double|twice|triple)\b|\bunclaimed (?:[a-z ]{0,15})?(?:prize|refund|payment|winnings|funds)\b/gi },
  { id: "asks-to-click", level: "check", pattern: /\b(?:click|tap|follow|open|visit)\b[^.!?\n]{0,20}\b(?:the |this |our )?(?:link|here|below)\b|\b(?:apply|renew|claim|pay|verify|update|confirm|book|reschedule|upgrade|unlock|restore|cancel)\b[^.!?\n]{0,25}\b(?:here|below|online now)\b|\breply (?:yes|y|stop|1|ok|no)\b|\bis (?:this|that) you\b|\blog ?in (?:to|on) (?:the|your) [a-z]+ (?:portal|site|account)\b|\bpress (?:1|one|\d)\b|\b(?:rebook|reactivate|activate|accept|collect|choose)\b[^.!?\n]{0,25}\b(?:here|below|online now)\b|\bcall (?:us |me )?(?:on |now |back )?(?:0|\+44\s?)\d{3}/gi },
  { id: "moves-to-private-chat", level: "check", pattern: /\b(?:message|text|contact|add|chat (?:with|to)) me on (?:whatsapp|telegram|signal|snapchat|instagram|kik)\b|\bmove (?:this|our chat) to (?:whatsapp|telegram)\b/gi },
  { id: "gift-card-or-crypto", level: "warning", pattern: /\b(?:gift ?cards?|(?:itunes|apple|google play|steam|amazon|ebay|xbox|playstation|psn) (?:gift )?(?:cards?|vouchers?)|bitcoin|crypto(?:currency)?|usdt|tether|btc)\b/gi },
  // Asks and threats aimed at children and teens: intimate pictures, threats to share them, and free game currency.
  { id: "asks-for-images", level: "warning", pattern: /\b(?:send|show|give|swap|trade)\b[^.!?\n]{0,25}\b(?:nudes?|naked|topless|underwear|private (?:pics?|photos?|pictures?)|sexy (?:pics?|photos?|pictures?)|spicy (?:pics?|photos?))\b|\b(?:pics?|photos?|pictures?|selfies?|videos?) of (?:you|yourself)\b[^.!?\n]{0,40}\b(?:in (?:bed|your underwear|the bath|your room)|alone|no one|nobody|between us|delete|private|our secret)\b/gi },
  { id: "image-threat", level: "warning", pattern: /\b(?:i have|i've got|i got|we have|got) (?:your|the|those|these|all your) (?:pics?|photos?|pictures?|videos?|nudes|screenshots)\b|\b(?:send|share|post|show|leak|spread)\b[^.!?\n]{0,25}\b(?:pics?|photos?|pictures?|videos?|nudes|screenshots)\b[^.!?\n]{0,30}\bto (?:your|all your|everyone|every)\b|\bunless you pay\b|\bor (?:i|we)(?:'ll| will) (?:post|leak|spread|expose)\b/gi },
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
const SELF_ASKS: SignalId[] = ["asks-for-money", "asks-for-code", "asks-for-details", "remote-access"];
// Everyday codes that aren't security codes: WiFi, doors, dress codes, discounts, postcodes.
export const EVERYDAY_CODE = /\b(?:wi-?fi|router|door|gate|alarm|dress|discount|promo|voucher|post|area|zip) (?:password|code)\b|\b(?:netflix|disney\+?|spotify|prime video|iplayer|now tv|sky go|youtube premium) password\b|\bpassword for (?:the )?(?:netflix|disney\+?|spotify|prime video|iplayer|now tv|sky go|youtube premium)\b|\b(?:password|code) for (?:the |your )?(?:wi-?fi|router|front door|door|gate|alarm|\d+% off|discount)\b|\bpostcode\b/gi;
const WIFI_PASSWORD = EVERYDAY_CODE;
/** The sentence holding a position, so a context word may come before or after the cue. */
export function sentenceAround(text: string, at: number): string {
  // A decimal point ("£6.80") doesn't end a sentence.
  const before = text.slice(0, at).search(/(?:[^.!?\n]|\.(?=\d))*$/);
  const after = text.slice(at).search(/[!?\n]|\.(?!\d)/);
  return text.slice(before, after < 0 ? text.length : at + after);
}
// "In the meeting, can you share your screen?" is work. "Share your screen with me on Zoom so I can fix your
// bank account" is not, so money words cancel the exemption.
const MEETING_WORD = /\b(?:meeting|zoom|teams|class|slides|presentation|lesson|webinar|google meet|on the call|in the call)\b/i;
const MONEY_WORD = /\b(?:bank|banking|account|refund|payment|money|card|transfer|virus|hacked|fix)\b/i;
export function meetingShare(sentence: string): boolean {
  return MEETING_WORD.test(sentence) && !MONEY_WORD.test(sentence);
}
// The same claimed organisations rule out an own-pot move with or without the structured reader.
export const ORGANISATION = /\b(?:bank|banking|hmrc|dvla|dwp|council|police|officer|unit|nhs|hospital|amazon|paypal|apple|netflix|sky|bt|royal mail|evri|dpd|dhl|tv licensing|post office|booking\.com|instagram|uber|british gas|water company|exchange|lottery|department|team|hr|payroll|it department|security|customer|valued customer|delivery|parcel company|microsoft|ticketmaster|customs|advisers|provider|o2|ee|vodafone|hsbc|lloyds|barclays|natwest|santander|halifax|nationwide)\b/i;
const POT_MOVE = /\b(?:move|transfer|put|pop|shift)\b/gi;
const OWN_POT = /^(?:my|your)\s+(?:own\s+)?(?:[\w-]+\s+){0,2}(?:pot|savings|current|isa)\b(?:\s+(?:account|a\/c))?(?:$|[,;:]|\s+(?:before|after|when|for|please|today|tonight|tomorrow|now|like|on|if|love)\b)/i;
const NOT_OWN_POT = /\b(?:safe|secure|new|protect(?:ed)?|holding|verified|temporary|another|their|his|her|someone|we|we'?ll|our|us|me|fraud|investigat\w*|send|pay|give|lend|wire|forward|payee|recipient|account number|sort code)\b|https?:|www\./i;

// Only a single move with an explicit own destination. A source ("from my savings") says nothing
// about the payee. A second transfer or a claimed sender anywhere in the message ends the exemption.
export function ownPotsMove(sentence: string, text = sentence): boolean {
  const move = sentence.search(POT_MOVE);
  if (move < 0 || NOT_OWN_POT.test(text) || ORGANISATION.test(text) || text.match(POT_MOVE)?.length !== 1) return false;
  // "From your savings to my current" changes owner.
  if (/\bmy\b/i.test(sentence) && /\byour\b/i.test(sentence)) return false;
  const [, destination, ...other] = sentence.slice(move).trim().split(/\b(?:into|to|in)\s+/i);
  // A note may also mention a balance in current or savings, but never another payee.
  return !!destination && OWN_POT.test(destination) && other.every((part) => /^(?:current|savings)(?:$|\s+(?:by|for)\b)/i.test(part));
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
  let prefix = text.slice(Math.max(0, start - 60), start).replace(NOT_A_PROHIBITION, " ");
  let cut = -1;
  for (const brk of prefix.matchAll(CLAUSE_BREAK)) cut = (brk.index ?? 0) + brk[0].length;
  if (cut >= 0) prefix = prefix.slice(cut);
  return NEGATION.test(prefix);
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
      if (negated(text, start) || (SELF_ASKS.includes(id) && selfAction(text, start, match[0]))
        || (id === "asks-for-money" && ownPotsMove(sentenceAround(text, start), text))
        // "Paid by bank transfer: £16" on a receipt is a payment already made, not an ask.
        || (id === "asks-for-money" && /\b(?:paid|refunded|received|returned)\s+(?:by|via|with|to)\s+(?:bank\s+)?$/i.test(text.slice(Math.max(0, start - 30), start)))) {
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
      if (id === "remote-access" && /screen/i.test(match[0]) && meetingShare(sentenceAround(text, start))) {
        scan.lastIndex = start + 1;
        continue;
      }
      signals.push({ id, level, start, end: start + match[0].length });
      break; // one cue of each kind is enough to explain it
    }
  }
  const relation = RELATION.test(text);
  for (const story of text.matchAll(PHONE_STORY)) {
    const at = story.index ?? 0;
    if ((relation || /my new (?:number|phone|mobile)/i.test(story[0])) && !negated(text, at)) {
      signals.push({ id: "family-new-number", level: "warning", start: at, end: at + story[0].length });
      break;
    }
  }
  return signals.sort((a, b) => a.start - b.start);
}
