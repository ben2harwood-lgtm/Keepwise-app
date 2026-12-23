/**
 * Worry themes: what a worried parent types without using a help word ("some guy keeps messaging her on snap",
 * "he owes a dealer"). Any theme opens search with Find official help first and never says nothing matched. Matched,
 * never shown, and nothing is sent or kept. When unsure, a phrase counts as a worry: these patterns are wide on
 * purpose, with a few everyday readings ("scared of the dark", "food delivery app", "punch club game") taken out.
 *
 * Each theme is a list of patterns over the typed words, lower case, joined by single spaces with a space at each end
 * (" she s been going missing "). Apostrophes split words, so "won't" reads " won t ". Teen spellings and short forms
 * are read first (SPELLINGS), and a long word one letter away from a theme word is read as that word (TYPO_WORDS).
 */

/** Short forms and teen spellings, read as the plain words before the themes look. */
const SPELLINGS: Record<string, string> = {
  msg: "message", msgs: "messages", msging: "messaging", msgd: "messaged", messagin: "messaging", txt: "text", txts: "texts",
  txting: "texting", dm: "dms", dming: "dms", dmd: "dms", dmed: "dms", dmng: "dms", nite: "night", nites: "nights", tonite: "tonight",
  sum: "some", sum1: "someone", sumone: "someone", some1: "someone", som1: "someone", sumbody: "somebody", ppl: "people",
  u: "you", ur: "your", pix: "pics", pic: "pics", pictures: "pics", picture: "pics", photos: "pics", photo: "pics", piccies: "pics",
  wanna: "want to", gonna: "going to", gotta: "got to", wont: "won t", dont: "don t", doesnt: "doesn t", didnt: "didn t",
  hasnt: "hasn t", havent: "haven t", isnt: "isn t", cant: "can t", shes: "she s", hes: "he s", theyll: "they ll",
  theyre: "they re", theyve: "they ve", im: "i m", ive: "i ve", someones: "someone s", mans: "man s", bf: "boyfriend",
  gf: "girlfriend", yr: "year", yrs: "years", yo: "year old", insta: "instagram", snap: "snapchat",
  bc: "because", cuz: "because", coz: "because", tho: "though", nd: "and", n: "and", innit: "",
};

/**
 * Theme words a typo can reach ("sexting" and "threats" are left out: "setting" and "treats" are everyday words). A typed
 * word of 6 letters or more that the library doesn't know, with the same first letter and one letter away from
 * one of these, is read as it ("threatning", "groomin", "sucide").
 */
const TYPO_WORDS = ("threatening threatened threaten messaging messages message suicide suicidal stalking stalker "
  + "following followed missing harming harmed grooming groomed stabbed arrested gambling betting dealer dealing drunk "
  + "cocaine raped touched pretending strangers stranger disappeared disappearing sneaking unalive overdose overdosed "
  + "blackmail blackmailing pressured pressure scared terrified frightened bullied bullying exploited exploiting "
  + "weapons knives cannabis ketamine alcohol vodka laxatives starving anorexic bulimic county abused abusing "
  + "attacked assaulted assault followed police threatens").split(" ");

/** Fear of an everyday thing is a child's fear, not a worry for help ("scared of the dark", "afraid of spiders"). */
const EVERYDAY_FEAR = "(?:the )?(?:dark|spiders?|dogs?|cats?|heights|clowns?|thunder|storms?|monsters?|ghosts?|bees|wasps|needles|"
  + "water|swimming|the doctors?|doctors?|dentists?|the dentist|horror|films?|movies?|games?|loud|noises?|bugs|insects|flying|"
  + "planes?|the vacuum|hoover|fireworks|santa|missing out|change|exams?|tests?|the sea|deep water)";

const FEAR = "(?:scared|scareed|scard|afraid|terrified|frightened|petrified|fearful|panicking|unsafe|not safe|in danger)";
const PERSON = "(?:guy|guys|man|men|bloke|blokes|stranger|strangers|adult|adults|grown|older|olders|someone|somebody|"
  + "person|people|lad|lads|teacher|coach|tutor|boy|boys|girl|girls|woman|women|lady)";
const CONTACT = "(?:messag\\w*|dms|text(?:s|ed|ing)?|chat(?:s|ted|ting)?|talk(?:s|ed|ing)?|add(?:s|ed|ing)?|friend request\\w*|call(?:s|ed|ing)?|"
  + "ring(?:s|ing)?|send\\w*|sent|gift\\w*|follow\\w* (?:her|him) on|video call\\w*|facetim\\w*|contact(?:s|ed|ing)?|groom\\w*)";
const PLACE_ONLINE = "(?:online|internet|snapchat|tiktok|instagram|insta|discord|roblox|fortnite|minecraft|xbox|playstation|ps5|ps4|"
  + "whatsapp|facebook|telegram|kik|omegle|twitch|youtube|a game|game|games|gaming|app|apps|the app|chat|discord)";

const THEMES: readonly { name: string; patterns: readonly RegExp[] }[] = [
  { name: "online strangers and adults contacting a child", patterns: [
    // Someone (a man, an older boy, a stranger, a teacher) messaging, adding, calling or sending to a child.
    new RegExp(` ${PERSON}(?: \\w+){0,4} ${CONTACT} `), new RegExp(` ${CONTACT}(?: \\w+){0,4} (?:from|by|to|with) (?:an? |some |this |that )?${PERSON} `),
    / (?:older|olders|grown|adult) (?:lad|lads|boy|boys|man|men|guy|guys|girl|girls|people|person|friends?|woman|women) /,
    / (?:olders|older ones|elders|groomer|predator|nonce|paedo\w*|pedo\w*|catfish\w*) /,
    / (?:linking|link up|linked) (?:with|up) /, / pretend\w* to be /, / fake (?:profile|account)\w* /,
    // Ages: an adult's age beside a child, or an online boyfriend or girlfriend.
    / (?:a|an|with|to|dating|by|from|and) (?:1[89]|[2-9]\d) (?:year|years|yr|yrs) old(?! (?:son|daughter|brother|sister|child|kid|boy|girl)) /, / (?:aged|age) (?:1[89]|[2-9]\d) /, / who (?:is|s|was) (?:1[89]|[2-9]\d) (?!(?:minutes?|mins?|hours?|hrs?|seconds?|pounds?|quid|percent|days?|weeks?|times?|euros?|dollars?) )/,
    / (?:boyfriend|girlfriend|partner|lover)(?: \w+){0,3} (?:online|on (?:snapchat|tiktok|instagram|discord|roblox|fortnite|xbox|a game)) /,
    / online (?:boyfriend|girlfriend|partner|friend who) /, / dating (?:an? )?(?:older|man|guy|adult|\d+) /,
    // Secrets, gifts and things a child won't explain.
    / (?:keep|kept|keeping) (?:it |this |that |them |the chat )?(?:a )?secret /, / secret (?:chat|account|phone|friend|boyfriend|girlfriend|app)\w* /,
    / (?:not to|don t|never) tell (?:you|me|anyone|his mum|her mum|his dad|her dad|mum|dad|his parents|her parents) /,
    / won t (?:tell|say) (?:me |us )?(?:who|where|what) /, / (?:where|who) (?:he|she|it|they) (?:got|get|gets) (?:it|them|the) /,
    / (?:never met|doesn t know|don t know|didn t know|not met|hasn t met|haven t met|does not know|do not know)(?: \w+){0,2} (?:him|her|them|in real life|irl|person) /,
    new RegExp(` ${PERSON}(?: \\w+){0,2} (?:he|she|they|i|we) (?:s |has |have |had )?(?:never|doesn t|don t|didn t|not) (?:know|met|meet) `),
    / (?:gifts?|presents?|robux|v bucks|vbucks|money|cash|trainers|clothes|a phone|new phone|lifts?) from (?:an? |some |this )?(?:stranger|man|guy|older|someone|somebody|people|person|lad|lads|boy|boys) /,
    / (?:giving|gave|given|gives) (?:him|her|them) (?:lifts?|gifts?|presents|trainers|robux|vbucks|v bucks|vapes?|drink|alcohol) /,
    / came home (?:drunk|high|late at night|bruised|hurt|crying|covered in) /, / (?:new|expensive|designer)(?: \w+){0,2} (?:phone|trainers|clothes|jacket|stuff|gear)(?: \w+){0,5} (?:won t|wouldn t|doesn t|not|refuses to) (?:say|tell|explain) /,
    / (?:unknown|withheld|private) (?:numbers?|callers?|accounts?) /, / numbers? (?:i|he|she|we|they) (?:don t|doesn t|didn t|do not|does not) (?:know|recognise) /,
    / (?:getting|gets|got|receiv\w*) (?:\w+ )?(?:calls|messages|texts|dms|snaps)(?: \w+){0,6} (?:late at night|middle of the night|all night|at \d+ ?am|\d+am) /,
    / live ?stream\w*(?: \w+){0,3} (?:strangers?|people|men|adults|older) /, / on (?:camera|webcam|cam) /,
    / do (?:things|stuff|something) (?:on|for|with) /, / (?:asking|asked|asks|making|made|told|telling|tells|pressur\w*|forcing|forced|begging|begged) (?:her|him|them|my \w+) (?:to )?(?:send|show|take pics|meet|keep|delete|come over|get in|strip|undress|touch) /,
  ] },
  { name: "meeting someone", patterns: [
    / (?:met|meet|meeting|meets|meetup|meet up|met up)(?: up)?(?: with)? (?:an? |some |this |that )?(?:someone|somebody|man|men|guy|guys|boy|boys|girl|girls|person|people|stranger|strangers|adult|older|him|her|them|lad|lads)(?: \w+){0,3} (?:from|on|off|through|via|in) /,
    new RegExp(` (?:met|meet|meeting|meets) (?:\\w+ ){0,3}(?:online|on ${PLACE_ONLINE}|from ${PLACE_ONLINE}|off ${PLACE_ONLINE}|through ${PLACE_ONLINE}|in real life|irl) `),
    new RegExp(` (?:she|he|they) (?:s |has |have |had )?(?:met|meet) on ${PLACE_ONLINE} `), / (?:met|meet|meeting) (?:up )?(?:in person|in real life|irl) /,
    / (?:go|going|gone|went|goes|wants to go|planning) (?:to )?(?:meet|see|visit) (?:a |an |some |this |that )?(?:man|guy|boy|girl|older|stranger|someone|somebody|person|adult|lad|bloke) /,
    / (?:to )?(?:see|meet|meeting|visit|visiting) (?:a|an|some|this|that) (?:man|men|guy|bloke|stranger|older|adult) /,
  ] },
  { name: "exploitation and county lines", patterns: [
    / county ?lines? /, / trap ?(?:house|line|phone) /, / cuckoo\w* /, / (?:carry|carrying|carried|carries|hold|holding|holds|stash\w*|deliver\w*|drop\w* off|run|running)(?: \w+){0,2} (?:stuff|packages?|parcels?|bags?|drugs|gear|ting|tings|for (?:older|them|some|a|people|lads|boys|men)) /,
    / (?:made|making|forced|forcing|told|telling|pressur\w*) (?:him|her|them)(?: \w+){0,2} (?:to )?(?:carry|hold|sell|deliver|run|move|give|pay|steal|nick|send) /,
    / (?:dealing|dealer|dealers|deal drugs|shotting|shot for|shotter\w*|running for|working for (?:some|older|them|a gang)|on the road|roadman|road man|ops|gangs?|gangster\w*) /,
    / (?:in|got|gotten|getting|owes?|owed|owing) (?:a |into |in )?(?:debt|trouble with)/, / (?:owes|owe|owed|owing) /, / beef with /,
    / exploit\w* /, / traffick\w* /, / modern slavery /,
  ] },
  { name: "drugs and alcohol", patterns: [
    / (?:weed|cannabis|skunk|spliff\w*|joint|joints|bong|edibles|thc|cbd|coke|cocaine|ket|ketamine|mdma|ecstasy|molly|pills|powder|baggies?|bag of|spice|nos|nitrous|balloons|laughing gas|xanax|codeine|lean|drugs?|stoned|high on|getting high|got high|smok\w*|vap\w*|e cig\w*|elf bar\w*|drunk|alcohol\w*|vodka|booze|cider|wine|beer|spirits|hammered|wasted|pissed|blackout|passed out) /,
    / found (?:a |some |loads of |lots of |a lot of |wads of |)?(?:cash|money|bags?|scales|tin foil|foil|lighters?|rizla\w*|papers|grinder|pills|baggies?|vapes?) /,
  ] },
  { name: "running away or a missing child", patterns: [
    / (?:ran|run|runs|running|gone|went) (?:away|off) /, / runaway /, / missing /, / go(?:ne|es|ing)? missing /,
    / (?:didn t|did not|hasn t|has not|haven t|not|never|won t|doesn t|didnt) (?:come|came|coming|been|got|get) (?:back )?home /, / not (?:back|home) yet /,
    / (?:stay\w*|out|been out) all night /, / (?:sneak\w*|snuck|creep\w*|climb\w*) out /, / sleep\w* (?:at|over at|round) (?:some|a|an|this|that|his|her)(?: \w+){0,2} (?:man|man s|guy|guy s|bloke|older|stranger|stranger s|strangers|adult|flat|house|place) /,
    / (?:man|man s|guy s|bloke s|stranger s|strangers|older lad s|someone s) (?:flat|house|place|car|van) /,
    / disappear\w* (?!messages)(?:for|again|after|at|every|from|without|overnight|off)\b/, / (?:wants to|want to|going to|try\w* to) disappear /, / disappeared /,
    / (?:can t|cannot|couldn t) (?:find|reach|get hold of|contact) (?:him|her|them) /, / (?:hasn t|not|haven t) (?:answered|replied|been seen|heard from) /, / no one knows where /,
  ] },
  { name: "self-harm and suicide", patterns: [
    / (?:suicid\w*|sucid\w*|suicd\w*|unaliv\w*|un alive\w*|self ?harm\w*|selfharm\w*|kms|kys) /, / kill\w* (?:her|him|my|them|your|one)? ?sel(?:f|ves) /,
    / (?:want\w*|wanna|wish\w*|going|trying|tried|try) (?:to )?(?:die|be dead|not be here|not exist|end it|end (?:it all|his life|her life|my life|their life|everything)|disappear|sleep forever) /,
    / (?:better off|happier|fine) without (?:him|her|me|them) /, / (?:no|not|any) (?:point|reason) (?:to|in) (?:live|living|go on|being here) /, / hat\w* (?:her|him|my|them)sel(?:f|ves) /,
    / (?:cut|cuts|cutting|cutted|scratch\w*|burn\w*|hurt\w*|harm\w*) (?:her|him|my|them)sel(?:f|ves) /, / (?:cut|cuts|cutting|cutted|scratch\w*|burn\w*|burnt) (?:(?:her|his|my|their) )?(?:arms?|legs?|wrists?|thighs?|skin|stomach) /, / (?:her|his|my|their) (?:arms?|legs?|wrists?|thighs?) (?:cut|cuts|scars?|marks?|bleeding) /,
    / (?:blades?|razors?|sharpener blades) /, / (?:goodbye|suicide) (?:note|letter|message|text) /, / note (?:saying|that says|says) goodbye /,
    / (?:took|taken|takes|swallowed|swallow) (?:a |all |loads |lots |a load |a bunch |too many |some )?(?:of )?(?:his |her |my |the |their )?(?:pills|tablets|paracetamol|meds|medication) /, / overdos\w* /,
    / (?:give|given|giving|gave) (?:up|away (?:his|her) (?:stuff|things)) on (?:life|everything) /, / (?:dark|bad|scary) thoughts /, / (?:depressed|depression|hopeless) /,
  ] },
  { name: "eating", patterns: [
    / (?:making|made|makes|make) (?:her|him|them)sel(?:f|ves) (?:sick|throw up|vomit) /, / (?:throw\w*|threw|being sick|sick|vomit\w*) (?:up )?after (?:eating|meals?|food|dinner|tea|lunch) /,
    / (?:hasn t|has not|haven t|not|won t|doesn t|isn t|didn t|barely|hardly|stopped|refus\w*|skip\w*) (?:eat\w*|eaten|ate)(?: \w+){0,2} (?:properly|anything|for|in|much|enough|at all|days|weeks|meals?|lunch|breakfast|dinner|tea) /,
    / skip\w* (?:meals?|lunch|breakfast|dinner|tea) /, / (?:laxative\w*|diet pills|starv\w*|anorex\w*|bulimi\w*|binge\w*|purg\w*) /, / (?:weigh\w*|calories|counting calories)(?: \w+){0,2} (?:every|all the time|obsess\w*|constantly) /, / (?:thinks|says) (?:she|he) s fat /,
  ] },
  { name: "violence", patterns: [
    / (?:stab|stabbed|stabbing|stabbings|knife|knives|machete\w*|blade|weapon\w*|gun|guns|shot at|acid) /,
    / jump(?:ed|ing)? (?:him|her|them|my|on (?:him|her)) /, / beat\w* (?:him|her|them|my \w+) up /, / beaten up /, / batter\w* /,
    / (?:attack\w*|assault\w*|mugged|mugging|robbed|robbing|kicked in|glassed|bottled) /, / (?:punched|kicked|hit|hits|slapped|strangled|choked|pushed) (?:him|her|them|me|my) /,
    / (?:got|get|gets|getting|been|was|in) (?:in |into )?(?:a |loads of |lots of )?(?:fight|fights|scrap|scraps) /, / (?:gonna|going to|go) (?:get|hurt|kill|jump|stab|batter|shank|smash|beat) (?:him|her|them|you|me) /,
    / kill (?:him|her|them|you|me|my) /, / shank\w* /, / (?:bruises|bruised|black eye) /,
  ] },
  { name: "stalking and following", patterns: [
    / follow\w* (?:her|him|me|us|my \w+|them)(?: \w+)? (?:home|around|everywhere|to school|from school|to work|in a car) /, / (?:keeps|keep|kept|been) follow\w* /,
    / (?:turning|turns|turned|turn|showing|shows|showed|show) up (?:at|outside|everywhere|uninvited|again) /, / keeps? (?:turning|showing) up /,
    /(?<! i| we| to| can i| should i) (?:track\w*|trac\w*) (?:her|him|me|us|my|them|their)(?: \w+)? (?:location|phone|car|movements|every|everywhere) /, / tracking (?:her|him|me|us|them) /,
    / (?:has|got|knows|knowing) (?:her|his|my|our|their) (?:location|address|school|live location) /, / (?:location|address)(?: \w+){0,2} (?:keeps|showing up|stranger|man|turned up|someone) /,
    / (?:watching|parked|waiting|hanging around) (?:outside |near |by |at )?(?:our|the|her|his|my) (?:house|home|school|flat|door|work) /, / (?:snap ?map|snapchat map)(?: \w+){0,4} (?:stranger|man|someone|house|flat|address) /,
    / (?:my|her|his|an) ex(?: boyfriend| girlfriend| partner| husband| wife)?(?: \w+){0,3} (?:keeps|following|turning|showing|messaging|texting|calling|won t|watching|tracking|threatening|harass\w*) /, / harass\w* /,
  ] },
  { name: "threats", patterns: [
    / (?:threat\w*|threaten\w*|thretn\w*|thret\w*|threatn\w*|intimidat\w*) /, / or else /, / unless (?:he|she|they|you|i|we) /,
    / (?:they|he|she|someone) (?:ll|will|said|says|say|is going to|re going to|s going to)(?: \w+){0,3} (?:share|post|send|leak|expose|hurt|kill|spread|release) /,
    / (?:want|wants|wanted|demand\w*|asking for|asked for) (?:\d+|gift cards?|bitcoin|crypto)(?! (?:hours?|minutes?|mins|years?|year old|days?|weeks?) )/, / demand\w* (?:money|cash|payment|robux) /, / (?:pay|paying|pays) (?:them|up|or) /, / (?:post|share|leak|send|spread|expose) (?:his|her|the|their|my)(?: \w+)? (?:pics|nudes|videos?|secrets|chats?) /,
    / (?:share|post|leak|send|spread) the (?:pics|video|videos|chats?) /, / got (?:a |some )?(?:pics|videos?|screenshots?) of (?:him|her|them) /,
  ] },
  { name: "sexual content and abuse", patterns: [
    / (?:dick|d|cock|willy|privates|explicit|rude|dirty|sexy|sexual|naked|nude|nudes|nudez|nood\w*) (?:pics|photos?|images?|videos?|snaps?|messages|parts) /,
    / (?:pics|videos?|selfies|snaps|photos?) of (?:her|him|them)sel(?:f|ves) /, / send (?:him|her|them|me|you) (?:pics|videos?|selfies|snaps|nudes|stuff) /, / (?:sending|sent|send\w*) (?:pics|videos?|selfies|snaps|nudes)(?: \w+){0,3} to (?:a|an|this|that|some|older|the) /,
    / (?:asking|asked|asks|wants|wanted|begging|pressur\w*)(?: \w+){0,2} (?:for|to send|to see) (?:pics|nudes|videos?|selfies|snaps|more) /,
    / (?:touch\w*|grope\w*|groping|fondl\w*|feel\w* up) (?:her|him|them) /, / (?:rape\w*|raping|molest\w*|sexual\w*|sex|abus\w*|indecent|flash\w* (?:at|her|him)|exposed himself|exposed herself|sext\w*|onlyfans|only fans|cam girl|webcam) /,
    / inappropriat\w* (?:touch\w*|messages|pics|photos?|videos?|relationship|comments|chats?|with (?:her|him)) /,
    / (?:strip|undress|take (?:her|his|their) clothes off|take off (?:her|his|their) clothes|in (?:her|his) underwear) /,
  ] },
  { name: "police and services", patterns: [
    / (?:police|polic|cops|feds|arrest\w*|custody|cautioned|a caution|social services|social worker|youth offending|charged with|criminal record) /,
  ] },
  { name: "scared or unsafe", patterns: [
    new RegExp(` ${FEAR}(?! of ${EVERYDAY_FEAR} )`), / (?:doesn t|don t|didn t|does not|not) feel (?:safe|ok|okay|right) /, / (?:won t|refus\w*|scared to|too scared to) (?:go to school|go out|leave the house|go home|come home|go online) /,
    / (?:something|someone) (?:is |s |has been |was )?(?:wrong|off|not right) with (?:her|him|them|my) /, / (?:being|got|been|getting) (?:groomed|used|exploited|pressured|controlled|manipulated) /,
  ] },
  { name: "money pressure and gambling", patterns: [
    / (?:gambl\w*|betting|bets|bet on|bookies|bookmaker\w*|bet365|casino\w*|slots|roulette|poker|scratch cards?|skin gambling|case opening|crash game) /,
    / (?:give|giving|gave|hand|handing|handed) (?:them|over|it over)(?: \w+){0,2} (?:money|dinner money|lunch money|pocket money|cash|phone|card|bank card) /,
    / (?:taking|took|takes|steal\w*|stole|nick\w*) (?:his|her|their) (?:money|dinner money|lunch money|pocket money|cash|bank card|card) /,
    / (?:asked|asking|told|telling|pressur\w*|made|making)(?: \w+){0,2} (?:to )?(?:send|give|pay|transfer|lend) (?:money|cash|£|\d+|them|him|her) /, / send(?:ing)? money to (?:someone|somebody|a|an|this|that|some|people|him|her|them) /,
    / (?:money|cash|£\d+|\d+ quid|gift cards?)(?: \w+){0,3} (?:to|from|for) (?:someone|somebody|a stranger|strangers|a man|a guy|people) (?:he|she|they)? ?(?:met|doesn t|don t|online)/,
    / (?:money mule|mule|moving money|account for someone) /,
  ] },
];

/** Readings that are everyday words ("meet her friends in town", "disappearing messages", "find my iphone"), left out first. */
const EVERYDAY: readonly RegExp[] = [
  / (?:meet|meeting|met)(?: up)?(?: with)? (?:her|his|their|my|our|some|new)? ?(?:friends|mates|friend|mate|family|nan|nana|grandma|grandad|grandparents|cousins?|teacher|class|classmates|team|coach at training) (?:in|at|after|for|from school|tomorrow|today|this|on saturday|on sunday)\b/,
  / disappearing (?:messages|chats|photos|pics) /, / (?:messages|chats|photos|pics) disappear\w* /, / find my (?:iphone|phone|device|friends) /,
  / location sharing with (?:family|us|me) /, / dealing with /, / killing time /, / punch club /, / food delivery /, / (?:smoke|smoking) (?:alarm|detector) /,
];

/**
 * Help words used in an everyday way, which the help-word groups in search.ts then leave out: meeting friends or family
 * ("she wants to meet her friends in town") and a phone's sharing settings ("family sharing", "location sharing").
 * search.ts asks only when no worry theme shows.
 */
const EVERYDAY_HELP_WORDS: readonly { pattern: RegExp; words: readonly string[] }[] = [
  { pattern: EVERYDAY[0], words: ["meet", "meeting", "met", "meets"] },
  { pattern: / (?:location|family|screen|file|photo|password|wifi|wi fi|calendar|purchase|app) sharing /, words: ["sharing", "shared"] },
  { pattern: / shar(?:e|ed|ing) (?:my |our |his |her |their )?(?:location|screen|wifi|wi fi|calendar|password|purchases|apps?) (?:with )?(?:family|us|me|the family|each other|partner|kids|children)? ?/, words: ["share", "shared", "sharing"] },
];

export function everydayWords(typed: readonly string[]): Set<string> {
  const said = ` ${typed.join(" ")} `;
  return new Set(EVERYDAY_HELP_WORDS.filter(({ pattern }) => pattern.test(said)).flatMap(({ words }) => words));
}

function normalise(typed: readonly string[], known: (word: string) => boolean): string {
  const read = typed.flatMap((word) => (SPELLINGS[word] ?? word).split(" ").filter(Boolean)).map((word) => {
    if (word.length < 6 || known(word) || TYPO_WORDS.includes(word)) return word;
    // Typos rarely touch the first letter, and "setting" is not "betting".
    return TYPO_WORDS.find((theme) => theme[0] === word[0] && oneEditApart(word, theme)) ?? word;
  });
  return ` ${read.join(" ")} `;
}

/** True when one missed, added, changed or swapped letter turns one word into the other. */
export function oneEditApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i]) i++;
  if (a.length === b.length) {
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.slice(i) === long.slice(i + 1);
}

/**
 * The worry themes the typed words touch, by name, after everyday readings are taken out. `known` says whether the
 * library already knows a word, so a known word is never read as a typo of a theme word ("setting" is not "betting").
 */
export function worryThemes(typed: readonly string[], known: (word: string) => boolean = () => false): string[] {
  let said = normalise(typed, known);
  for (const pattern of EVERYDAY) said = said.replace(new RegExp(pattern.source, "g"), " ");
  return THEMES.filter(({ patterns }) => patterns.some((pattern) => pattern.test(said))).map(({ name }) => name);
}
