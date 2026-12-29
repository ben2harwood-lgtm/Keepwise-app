/**
 * Words a worried parent might type, matched by "Find it" (features/library-search/search.ts) and never shown on
 * any page. They live in lib/, outside the content lint's copy folders, because they must include words the lint
 * bans from visible copy (such as "coach"): a parent may type them, and search must still catch them.
 * Nothing in this file may be rendered. tests/ult/t15/worry-not-rendered.test.ts checks that.
 */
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

/**
 * Short forms and teen spellings, read as the plain words before the themes look. A Map, never an object: a typed word
 * such as "constructor" or "__proto__" must not read an inherited property.
 */
const SPELLINGS: ReadonlyMap<string, string> = new Map(Object.entries({
  msg: "message", msgs: "messages", msging: "messaging", msgd: "messaged", messagin: "messaging", txt: "text", txts: "texts",
  txting: "texting", dm: "dms", dming: "dms", dmd: "dms", dmed: "dms", dmng: "dms", nite: "night", nites: "nights", tonite: "tonight",
  sum: "some", sum1: "someone", sumone: "someone", some1: "someone", som1: "someone", sumbody: "somebody", ppl: "people",
  u: "you", ur: "your", pix: "pics", pic: "pics", pictures: "pics", picture: "pics", photos: "pics", photo: "pics", piccies: "pics",
  wanna: "want to", gonna: "going to", gotta: "got to", wont: "won t", dont: "don t", doesnt: "doesn t", didnt: "didn t",
  hasnt: "hasn t", havent: "haven t", isnt: "isn t", cant: "can t", shes: "she s", hes: "he s", theyll: "they ll",
  theyre: "they re", whats: "what s", wheres: "where s", whos: "who s", theyve: "they ve", im: "i m", ive: "i ve", someones: "someone s", mans: "man s", bf: "boyfriend",
  gf: "girlfriend", yr: "year", yrs: "years", yo: "year old", insta: "instagram", snap: "snapchat",
  bc: "because", cuz: "because", coz: "because", tho: "though", nd: "and", n: "and", innit: "",
  // Misspellings more than one letter out, and short forms, of words the themes read (eighth review, 25 Dec).
  harrased: "harassed", harrassed: "harassed", harrasing: "harassing", harrassing: "harassing", harrasment: "harassment",
  harrassment: "harassment", blackmale: "blackmail", blackmaled: "blackmailed", noodz: "nudes", noods: "nudes", nudez: "nudes",
  od: "overdose", ods: "overdose", oded: "overdosed", odd: "overdosed",
}));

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
  + "attacked assaulted assault police threatens blackmailed spiked groped radicalised radicalized extremist extremism terrorist "
  // Eighth review (25 Dec): "stalkd", "traffiked", "harased".
  + "stalked trafficked trafficking harassed harassing harassment").split(" ");

/** Fear of an everyday thing is a child's fear, not a worry for help ("scared of the dark", "afraid of spiders"). */
const EVERYDAY_FEAR = "(?:the )?(?:dark|spiders?|dogs?|cats?|heights|clowns?|thunder|storms?|monsters?|ghosts?|bees|wasps|needles|"
  + "water|swimming|the doctors?|doctors?|dentists?|the dentist|horror|films?|movies?|games?|loud|noises?|bugs|insects|flying|"
  + "planes?|the vacuum|hoover|fireworks|santa|missing out|change|exams?|tests?|the sea|deep water)";

const FEAR = "(?:scared|scareed|scard|afraid|terrified|frightened|petrified|fearful|panicking|unsafe|not safe|in danger)";
const PERSON = "(?:guy|guys|man|men|bloke|blokes|stranger|strangers|adult|adults|grown|older|olders|someone|somebody|"
  + "person|people|lad|lads|teacher|coach|tutor|boy|boys|girl|girls|woman|women|lady)";
/** Words that can sit inside a passive disclosure ("was still being shown", "keeps on getting sent"). */
const MEANWHILE = "(?:still|also|now|just|then|again|on|apparently|actually|even|always|constantly|repeatedly|regularly|already|"
  + "recently|currently|often|sometimes|definitely|deliberately)";
const CONTACT = "(?:messag\\w*|dms|text(?:s|ed|ing)?|chat(?:s|ted|ting)?|talk(?:s|ed|ing)?|add(?:s|ed|ing)?|friend request\\w*|call(?:s|ed|ing)?|"
  + "ring(?:s|ing)?|send\\w*|sent|gift\\w*|follow\\w* (?:her|him) on|video call\\w*|facetim\\w*|contact(?:s|ed|ing)?|groom\\w*)";
const PLACE_ONLINE = "(?:online|internet|snapchat|tiktok|instagram|insta|discord|roblox|fortnite|minecraft|xbox|playstation|ps5|ps4|"
  + "whatsapp|facebook|telegram|kik|omegle|twitch|youtube|a game|game|games|gaming|app|apps|the app|chat)";

/** Offering, sending or buying gifts, tickets, money or lifts. */
const GIFT = "(?:send\\w*|sent|buy\\w*|bought|giv\\w*|gave|pay\\w*|paid|offer\\w*|book\\w*|treat\\w*) (?:\\w+ ){0,5}"
  + "(?:(?:train|bus|coach|plane|travel) tickets?|tickets?|taxis?|ubers?|cabs?|a lift|lifts|money|cash|gifts?|presents?|robux|v bucks|vbucks|"
  + "gift cards?|trainers|a phone|new phone|clothes|vapes?|alcohol|drink|flights?|headsets?|skins|controllers?|games?)";

const THEMES: readonly { name: string; patterns: readonly RegExp[] }[] = [
  { name: "online strangers and adults contacting a child", patterns: [
    // Astra B02 (J02-1, J02-2): an adult's age said of someone ("he is 26 on snapchat", "this boy is 30"), never a time or a price.
    / (?:he|she|they|boy|girl|man|guy|lad|bloke|person|someone|somebody|friend) (?:is|s|are|re|was) (?:1[89]|[2-9]\d) (?!(?:minutes?|mins?|hours?|hrs?|seconds?|secs?|pounds?|quid|pence|p|percent|per|days?|weeks?|months?|times?|euros?|dollars?|levels?|points?|mb|gb) )/,
    // An adult's number on an app beside a younger child ("20 on snap with my 11 year old"), never money spent.
    new RegExp(`^(?=.* (?:(?:[1-9]|1[0-7]) (?:year|years|yr|yrs) old|(?:son|daughter|child|kid|boy|girl) (?:is|s) (?:[1-9]|1[0-7])) )(?=.*(?<!spent|spend|spending|paid|pay|paying|cost|costs|over|under|about|only|just|for|of|up to|topped up|top up|£) (?:1[89]|[2-9]\\d) (?:on|in|from) ${PLACE_ONLINE} )`),
    // Hiding or deleting a chat, an app or messages, one or many, how-to or not (Astra B02, J02-2).
    / (?:hide|hides|hiding|hid|hidden|unhide) (?:\w+ ){0,3}(?:chat|chats|app|apps|message|messages|conversation|conversations|text|texts|dms|snaps|pics|history) /,
    / (?:delete|deletes|deleted|deleting|wipe|wipes|wiped|wiping) (?:\w+ ){0,3}(?:chat|chats|message|messages|conversation|conversations|texts|dms|history) /,
    // Someone (a man, an older boy, a stranger, a teacher) messaging, adding, calling or sending to a child.
    new RegExp(` ${PERSON}(?: \\w+){0,4} ${CONTACT} `), new RegExp(` ${CONTACT}(?: \\w+){0,4} (?:from|by|to|with) (?:an? |some |this |that )?${PERSON} `),
    / (?:older|olders|grown|adult) (?:lad|lads|boy|boys|man|men|guy|guys|girl|girls|people|person|friends?|woman|women) /,
    / (?:olders|older ones|elders|groomer|predator|nonce|paedo\w*|pedo\w*|catfish\w*) /,
    / (?:linking|link up|linked) (?:with|up) /, new RegExp(` (?:from|on) ${PLACE_ONLINE} (?:wants?|asked|asks|asking|invited|keeps asking|begging) (?:\\w+ ){0,2}to (?:come|go|visit|meet|stay|run) `), / pretend\w* to be /, / fake (?:profile|account)\w* /,
    // Ages: an adult's age beside a child, or an online boyfriend or girlfriend.
    / (?:a|an|with|to|dating|by|from|and) (?:1[89]|[2-9]\d) (?:year|years|yr|yrs) old(?! (?:son|daughter|brother|sister|child|kid|boy|girl)) /, / (?:aged|age) (?:1[89]|[2-9]\d) /, / who (?:is|s|was) (?:1[89]|[2-9]\d) (?!(?:minutes?|mins?|hours?|hrs?|seconds?|pounds?|quid|percent|days?|weeks?|times?|euros?|dollars?) )/,
    // An adult's age with no "a" before it ("18 year old on snapchat"), never one's own grown child or a plural ("for 18 year olds").
    / (?<!my |our )(?:1[89]|[2-9]\d) (?:year|years|yr|yrs) old(?! (?:son|daughter|brother|sister|child|kid|boy|girl|nephew|niece|cousin)s? )(?!s) /,
    // "older" or a grown man beside an app or a child ("older kids on fortnite", "grown man commenting on her tiktok").
    new RegExp(` (?:older|grown|grown up|adult) (?:\\w+ ){0,3}(?:on|from|in|via|through|playing) ${PLACE_ONLINE} `),
    / (?:boyfriend|girlfriend|partner|lover)(?: \w+){0,3} (?:online|on (?:snapchat|tiktok|instagram|discord|roblox|fortnite|xbox|a game)) /,
    / online (?:boyfriend|girlfriend|partner|friend who) /, / (?:boyfriend|girlfriend|boyfrend|bf)(?: \w+){0,3} (?:no one|nobody|noone|never) (?:has |have |had )?(?:ever )?(?:met|seen|knows|knew) /,
    / (?:\d+|much|lot|way|far) (?:yr |year |years )?(?:old |older )?(?:boyfriend|girlfriend|boyfrend|man|guy|bloke) /, / (?:seeing|going out with|dating|with) (?:a |an )?(?:much |way |lot )?older (?:man|guy|bloke|lad|boy|woman) /,
    / (?:offered|offering|offers|gave|gives|giving|buys?|bought|buying) (?:\w+ ){0,3}(?:a lift|lifts|sweets|gifts?|stuff|money|cash|a job|modelling|modeling|work) /,
    new RegExp(` ${PERSON}(?: \\w+){0,3} (?:near|outside|by|at|hanging around) (?:the |our |her |his |a )?(?:school|park|house|home|gates) `),
    new RegExp(` (?:stranger|strangers|a man|some man|a guy|older lad|older man)(?: \\w+){0,4} (?:keeps|keep|kept|been|is) (?:add\\w*|messag\\w*|talk\\w*|ask\\w*|follow\\w*) `), / dating (?:an? )?(?:older|man|guy|adult|\d+) /,
    // Secrets, gifts and things a child won't explain.
    / (?:keep|kept|keeping) (?:it |this |that |them |the chat )?(?:a )?secret /, / secret (?:\w+ ){0,2}(?:chat|account|phone|friend|boyfriend|girlfriend|app)\w* /,
    // A second or hidden account, near its app's name ("a second snapchat account", sixth review, 23 Dec).
    / (?:second|2nd|another|fake|hidden|burner|spam) (?:\w+ ){0,2}accounts? /, / finsta\w* /,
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
    / do (?:things|stuff|something) (?:on|for|with) /,
    // Moving a child to another app or a private chat ("asked my son to switch to telegram").
    / (?:wants?|wanted|asked|asks|asking|told|telling|tells|begg\w*|pressur\w*|getting|got) (?:\w+ ){0,3}(?:to )?(?:move|switch|swap|go|come|chat|talk) (?:over )?(?:to|on|onto) (?:snapchat|telegram|whatsapp|discord|kik|signal|instagram|wickr|a private|private|another app|a different app|dms) /,
    / (?:talk|chat|speak|messag)\w* (?:in )?(?:private|privately|in secret|secretly) /, / (?:asking|asked|asks|making|made|told|telling|tells|pressur\w*|forcing|forced|begging|begged) (?:her|him|them|my \w+) (?:to )?(?:send|show|take pics|meet|keep|delete|come over|get in|strip|undress|touch) /,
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
    / (?:forced|forcing|pressured|pressuring|pushed|groomed|coerced|paid|paying) (?:\w+ ){0,2}(?:to|into) /, / (?:made|making|makes|told|telling) (?:\w+ ){0,2}to (?:steal|shoplift|nick|sell|carry|deliver|hold|hide|move|run|fight|hurt|do things|do stuff|send|meet|keep|lie|join|go to|post|stash|look after) /,
    / (?:made|making|makes) (?:him|her|them) (?:do|steal|shoplift|nick|sell|carry|hold|hide|send) /,
    / (?:steal|stealing|shoplift\w*|nicking) (?:for|with) (?:older|some|them|a|the) /,
    / (?:lent|lend\w*|loan\w*|let \w+ use|giv\w*|gave|given|sold|sell\w*|hand\w*) (?:\w+ ){0,3}(?:bank account|bank card|account details|debit card|card details|sort code|card and pin|pin number) /,
    / (?:open\w*|set up|using|use|used) (?:\w+ ){0,2}(?:bank account|account|card) (?:for|to) (?:a |an |someone|somebody|his|her|their|some|older|them|people) /, / money (?:mule|muling) /,
    / hid(?:e|es|ing|den)? (?:\w+ ){0,2}(?:messages|chats|texts|apps|photos|pictures|pics|history|conversations|accounts?|snaps|dms) /,
  / (?:two|2|three|3|second|extra|secret|burner|hidden) (?:phones?|sims?|sim cards?|mobiles?) /, / burner\w* /,
    / (?:on|in) the roads? /, / (?:joined|join|joining|in) (?:a )?gang /, / gang\w* /,
    / (?:taken over|took over|moved into|staying (?:at|in)|living (?:at|in)) (?:his |her |their |my |our |the |a )?(?:neighbours? )?(?:flat|house|place|home) /,
    / (?:paid|paying|offered|offers|offering) (?:\w+ ){0,3}(?:to post|to carry|to deliver|to drop|to hold|for pics|modelling|modeling|a job|work|money|cash|loads) /,
    / (?:loads|lots|wads|rolls|bundles) of (?:cash|money|notes) /, / (?:has|got|having|with) (?:loads|lots|wads) of (?:cash|money|new stuff) /,
    // Gifts, tickets, money or lifts offered by an online contact or an older person ("his online mate wants to send him a train ticket").
    new RegExp(` (?:${PLACE_ONLINE}|older|grown up|adult) (?:\\w+ )?(?:mate|mates|friend|friends|buddy|buddies|contact|boyfriend|girlfriend|guy|man|bloke|lad|lads|person|people|someone|somebody|woman)(?: \\w+){0,6} ${GIFT} `),
    new RegExp(` ${PERSON}(?: \\w+){0,3} (?:he|she|they) (?:met|know|knows) (?:online|on ${PLACE_ONLINE})(?: \\w+){0,6} ${GIFT} `),
    new RegExp(` (?:stranger|strangers|older (?:man|men|guy|guys|lad|lads|boy|boys|bloke|woman)|a man|some man|this man|a guy|some guy|this guy|a bloke|some bloke)(?: \\w+){0,6} ${GIFT} `),
    / (?:train|bus|coach|plane) tickets? (?:from|off) (?:an? |some |this |his |her )?(?:online|older|man|guy|stranger|someone|somebody|mate he met|friend he met|friend she met) /,
    / picked up (?:by|in) (?:a |an |some )?(?:car|van|man|stranger|older) /, / (?:a |some )?(?:car|van) (?:i|we) (?:don t|doesn t|didn t|do not) (?:know|recognise|recognize) /,
  ] },
  { name: "drugs and alcohol", patterns: [
    / (?:weed|cannabis|skunk|spliff\w*|joint|joints|bong|edibles|thc|cbd|coke|cocaine|ket|ketamine|mdma|ecstasy|molly|pills|powder|baggies?|bag of|spice|nos|nitrous|balloons|laughing gas|xanax|codeine|lean|drugs?|stoned|high on|getting high|got high|smok\w*|vap\w*|e cig\w*|elf bar\w*|drunk|alcohol\w*|vodka|booze|cider|wine|beer|spirits|hammered|wasted|pissed|blackout|passed out) /,
    / sniff\w* (?:gas|glue|aerosols?|deodorant|lighter fluid|petrol|poppers) /, / (?:taking|took|takes|nicking|stealing) (?:\w+ ){0,2}(?:tablets|pills|meds|medication|painkillers) /, / (?:gas|glue|aerosol) sniff\w* /,
    / found (?:a |some |loads of |lots of |a lot of |wads of |)?(?:cash|money|bags?|scales|tin foil|foil|lighters?|rizla\w*|papers|grinder|pills|baggies?|vapes?) /,
  ] },
  { name: "running away or a missing child", patterns: [
    // Astra B02 (J02-1): "where is my son", never "where is my son's screen time".
    / where (?:is|s) (?:my|our) (?:son|daughter|child|kid|boy|girl|little one) (?!s )/, / where are (?:my|our) (?:children|kids|sons|daughters|boys|girls) /,
    // Somewhere to stay, and a child put out of home (After Astra: "safe place to go tonight").
    / (?:safe|somewhere|anywhere|nowhere|no where|a place|no place|place) (?:place |safe )?(?:for (?:\w+ ){1,2})?to (?:go|stay|sleep|live|run) /,
    / (?:kicked|thrown|chucked) (?:him |her |them |me )?out (?:of (?:the |our |his |her |my )?(?:house|home|flat)|and|by|tonight|last night) /,
    / (?:kicked|thrown|chucked) (?:him |her |them |me )?out $/, / homeless /, / sleep\w* rough /,
    / (?:ran|run|runs|running|gone|went) (?:away|off) /, / runaway /, / missing /, / go(?:ne|es|ing)? missing /,
    / (?:didn t|did not|hasn t|has not|haven t|not|never|won t|doesn t|didnt) (?:come|came|coming|been|got|get) (?:back )?home /, / not (?:back|home) yet /,
    / (?:stay\w*|out|been out) all night /, / (?:didn t|did not|hasn t|has not|never|not) (?:come|came) back /, / (?:hasn t|has not|didn t|did not|not) (?:slept|sleep|been) (?:at )?home /,
    / found (?:him|her|them) in (?:another|a different) (?:town|city|area|county) /, / (?:sneak\w*|snuck|creep\w*|climb\w*) out /, / sleep\w* (?:at|over at|round) (?:some|a|an|this|that|his|her)(?: \w+){0,2} (?:man|man s|guy|guy s|bloke|older|stranger|stranger s|strangers|adult|flat|house|place) /,
    / (?:man|man s|guy s|bloke s|stranger s|strangers|older lad s|someone s) (?:flat|house|place|car|van) /,
    / disappear\w* (?!messages)(?:for|again|after|at|every|from|without|overnight|off)\b/, / (?:wants to|want to|going to|try\w* to) disappear /, / disappeared /,
    / (?:can t|cannot|couldn t) (?:find|reach|get hold of|contact) (?:him|her|them) /, / (?:hasn t|not|haven t) (?:answered|replied|been seen|heard from) /, / no one knows where /,
  ] },
  { name: "self-harm and suicide", patterns: [
    / (?:suicid\w*|sucid\w*|suicd\w*|unaliv\w*|un alive\w*|self ?harm\w*|selfharm\w*|kms|kys) /, / kill\w* (?:her|him|my|them|your|one)? ?sel(?:f|ves) /,
    / (?:want\w*|wanna|wish\w*|going|trying|tried|try) (?:to )?(?:die|be dead|not be here|not exist|end it|end (?:it all|his life|her life|my life|their life|everything)|disappear|sleep forever) /,
    / (?:don t|doesn t|didn t|do not|does not|not|never|no longer) (?:want\w*|wanna|wish\w*) (?:to )?(?:be here|be around|be alive|live|exist|wake up|be in this world|go on) /,
    / (?:not|never|no longer) (?:be|being) (?:here|around|alive) (?:anymore|any more|no more|much longer|for long|soon|next \w+|by \w+) /, / (?:end|ends|ending|ended) (?:it|it all|things|everything|(?:his|her|my|their) life) /,
    / (?:better off|happier|fine) (?:dead|gone) /, / (?:wish\w*|wished) (?:she|he|they|i) (?:was|were|d|had) (?:never been born|never born|dead|not born|gone) /, / wish\w* (?:\w+ ){0,3}(?:never been born|never born|not been born|wasn t born|hadn t been born) /,
    / (?:life|living|everything) (?:is |s )?(?:pointless|not worth|meaningless) /, / (?:no one|nobody|noone) (?:would|will|d) (?:care|notice|miss) /,
    / (?:better off|happier|fine) without (?:him|her|me|them) /, / (?:no|not|any) (?:point|reason) (?:to|in) (?:live|living|go on|being here) /, / hat\w* (?:her|him|my|them)sel(?:f|ves) /,
    / (?:cut|cuts|cutting|cutted|scratch\w*|burn\w*|hurt\w*|harm\w*) (?:her|him|my|them)sel(?:f|ves) /, / (?:cut|cuts|cutting|cutted|scratch\w*|burn\w*|burnt) (?:(?:her|his|my|their) )?(?:arms?|legs?|wrists?|thighs?|skin|stomach) /, / (?:her|his|my|their) (?:arms?|legs?|wrists?|thighs?) (?:cut|cuts|scars?|marks?|bleeding) /,
    / (?:blades?|razors?|sharpener blades) /, / (?:marks|burns|scars|cuts|scratches) (?:on|all over) (?:her|his|their|my) (?:arms?|legs?|wrists?|thighs?|skin|stomach|body) /, / (?:goodbye|suicide) (?:note|letter|message|text) /, / note (?:saying|that says|says) goodbye /,
    / (?:took|taken|takes|swallowed|swallow) (?:a |all |loads |lots |a load |a bunch |too many |some )?(?:of )?(?:his |her |my |the |their )?(?:pills|tablets|paracetamol|meds|medication) /, / overdos\w* /,
    / (?:give|given|giving|gave) (?:up|away (?:his|her) (?:stuff|things)) on (?:life|everything) /,
    // Passive wishes to die: sleep and never wake up, in either order, and wishing to be gone ("wishes she wasn t alive").
    / (?:sleep\w*|asleep)(?: \w+){0,4} (?:and |then |to )?(?:never|and not|and n t|not ever|and don t|and won t|and wouldn t) (?:\w+ )?(?:wake|waking|woke) up /,
    / (?:never|not|don t|didn t|doesn t|wouldn t|won t) (?:\w+ )?(?:wake|waking|woke) up(?: \w+){0,4} (?:sleep\w*|asleep) /,
    / (?:wish\w*|want\w*|wanna|pray\w*) (?:\w+ ){0,3}(?:never|wouldn t|won t|didn t|doesn t|could not|couldn t) (?:\w+ )?(?:wake|waking) up /, / (?:want\w*|wanna) (?:\w+ ){0,2}not (?:to )?wake up /,
    / (?:wish\w*|want\w*|wanna) (?:\w+ ){0,3}(?:wasn t|weren t|was not|were not|isn t|wasnt) (?:alive|here|around|born|in this world) /,
    / (?:disappear|go away|vanish|fade away)\w* (?:forever|for ever|for good) /, / (?:wish\w*|want\w*) (?:\w+ ){0,3}(?:could|would|d) (?:just )?(?:die|disappear|stop existing|not exist|vanish|be gone|fade away) /,
    / stop existing /, / sewer ?slide /, / (?:hang|hangs|hanging|hanged) (?:her|him|my|them)sel(?:f|ves) /,
    // Giving things away, notes saying sorry or goodbye, medicines and ways to die (fifth review, 23 Dec).
    / (?:gave|giv\w*|given) (?:\w+ ){0,2}away (?:all )?(?:of )?(?:(?:her|his|their|my) )?(?:\w+ )?(?:stuff|things|belongings|possessions|teddy|teddies|jewellery|jewelry|clothes|games|toys|collection|favourite\w*) /,
    / (?:gave|giv\w*|given) away (?:\w+ ){0,3}(?:favourite|prized|precious|treasured|special) /,
    / (?:note|letter|message|text|diary)\w* (?:\w+ ){0,3}(?:saying|says|that says) (?:sorry|goodbye|bye|i love you|thank you|thanks) /, / sorry for everything /,
    / (?:paracetamol|ibuprofen|painkillers?|antidepressants?|sleeping pills|co codamol|noose|nooses) /,
    / (?:easier|better|happier) (?:for (?:everyone|you|us|them) )?(?:if|when) (?:she|he|i|they) (?:wasn t|weren t|was not|were not|isn t|wasnt|was gone|were gone|died|d gone|disappeared|not here|not around|never) /, / (?:wish\w*|want\w*|wanna) (?:\w+ ){0,7}(?:stay asleep|sleep forever|sleep for ever) /,
    / better off (?:not (?:waking up|being here|alive|around|existing)|never waking up|asleep forever) /,
    / (?:don t|doesn t|can t|cannot|not|never) see (?:the |any )?point (?:anymore|any more|in (?:anything|living|life|it all|being here)) /, / what s the point (?:of|in) (?:living|life|anything|being here|being alive) /,
    / (?:ways|how) to (?:die|kill (?:her|him|my|them)sel\w*|end (?:it|it all|my life|his life|her life)) /, / (?:googl\w*|search\w*|look\w* up) (?:\w+ ){0,2}(?:dying|suicide|overdose|how many pills) /, / (?:tired|sick) of (?:living|life|being alive) /, / (?:wish\w*|want\w*|hop\w*) (?:\w+ ){0,3}(?:get|got|be|was|gets) (?:hit|run over|knocked down) by /, / (?:dark|bad|scary) thoughts /, / (?:depressed|depression|hopeless) /,
  ] },
  { name: "eating", patterns: [
    // Binge eating, never binge watching (review of B02, 27 Dec).
    / binge\w* (?:eat\w*|ate|on (?:food|sweets|snacks|crisps|chocolate)|and (?:purg\w*|sick|vomit\w*|throw\w*)|then (?:purg\w*|makes?|made|throws?|threw|is sick|vomit\w*)) /, / (?:eat\w*|food) binge\w* /,
    / (?:making|made|makes|make) (?:her|him|them)sel(?:f|ves) (?:sick|throw up|vomit) /, / (?:throw\w*|threw|being sick|sick|vomit\w*) (?:up )?after (?:eating|meals?|food|dinner|tea|lunch) /,
    / (?:hasn t|has not|haven t|not|won t|doesn t|isn t|didn t|barely|hardly|stopped|refus\w*|skip\w*) (?:eat\w*|eaten|ate)(?: \w+){0,2} (?:properly|anything|for|in|much|enough|at all|days|weeks|meals?|lunch|breakfast|dinner|tea) /,
    / (?:hasn t|has not|haven t|won t|doesn t|isn t|didn t|not|stopped|refus\w*|barely|hardly) (?:to |been )?(?:eat|eats|eating|eaten|ate)(?: (?:at school|at home|at lunch|in front of \w+))?(?: (?:since|anymore|any more|now|because|cos|after|no more|again|these days|lately|at all)(?: \w+){0,6})? $/,
    / skip\w* (?:meals?|lunch|breakfast|dinner|tea) /, / (?:not|isn t|hasn t|stopped|won t) eat\w*(?: \w+){0,3} (?:thin|weight|skinny|bones) /, / (?:really|so|too|very|getting) (?:thin|skinny|underweight) /, / (?:laxative\w*|diet pills|starv\w*|anorex\w*|bulimi\w*|purg\w*) /, / (?:weigh\w*|calories|counting calories)(?: \w+){0,2} (?:every|all the time|obsess\w*|constantly) /, / (?:thinks|says) (?:she|he) s fat /,
    / (?:won t|doesn t|isn t|refus\w*|stopped|hasn t|barely|hardly) (?:\w+ )?eat(?:ing|en)? (?:and|but|since|anymore|any more|now|at all|properly|lately|because|cos|or|much) /,
    / (?:thinspo\w*|pro ?ana|pro ?mia|meanspo|bonespo|skinnytok|skinny tok) /,
    / obsess\w* (?:with|about|over) (?:(?:his|her|their|my) )?(?:weight|calories|food|body|looks|appearance|being thin|being skinny) /,
  ] },
  { name: "violence", patterns: [
    // Choking and blackout "games" and challenges (After Astra).
    / chok(?:e|es|ed|ing) /, / (?:blackout|fainting|pass out|passing out|skull breaker|benadryl) (?:game|challenge)s? /,
    / (?:stab|stabbed|stabbing|stabbings|knife|knives|machete\w*|blade|weapon\w*|gun|guns|shot at|acid) /,
    / jump(?:ed|ing)? (?:him|her|them|my|on (?:him|her)) /, / beat\w* (?:him|her|them|my \w+) up /, / beaten up /, / batter(?:ed|ing|s)? /,
    / (?:attack\w*|assault\w*|mugged|mugging|robbed|robbing|kicked in|glassed|bottled) /, / (?:punched|kicked|hit|hits|slapped|strangled|choked|pushed) (?:him|her|them|me|my) /,
    / (?:got|get|gets|getting|been|was|in) (?:in |into )?(?:a |loads of |lots of )?(?:fight|fights|scrap|scraps) /, / (?:gonna|going to|go) (?:get|hurt|kill|jump|stab|batter|shank|smash|beat) (?:him|her|them|you|me) /,
    / kill (?:him|her|them|you|me|my) /, / shank\w* /, / (?:bruises|bruised|black eye) /,
    / punch(?:ed|es|ing)? /, / (?:was|were|been|got|get|gets|getting|being|is|keeps getting) (?:\w+ )?(?:punched|kicked|hit|slapped|strangled|choked|pushed|shoved|thumped|headbutted|smacked|battered|beaten|bashed|jumped|attacked|hurt|stamped on|knocked out) /,
    / (?:rough|violent|aggressive) (?:with|on|towards|to) (?:him|her|them|my|the kids?|the children) /, / rough\w* (?:him|her|them) up /, / manhandl\w* /,
    / (?:push\w*|shov\w*|throw\w*|threw|grab\w*|drag\w*) (?:him|her|them|my \w+)(?: \w+){0,2} (?:around|about|over|across|against|into|down) /,
    / (?:blades?|machete\w*|zombie knife|knuckle ?dusters?|tasers?|pepper spray|crossbows?|knives|knife) /,
    / (?:carr\w*|bring\w*|brought|took|takes|taking|hid\w*|hidden|keeps?|kept|found|has|have|got)(?: \w+){0,3} (?:a |an )?(?:screwdriver|hammer|bat|scissors|knuckle\w*|taser|blade|weapon)s? /,
    / (?:talk\w*|said|says|saying) (?:about )?(?:hurting|killing|stabbing|shooting|attacking) /,
  ] },
  { name: "violent videos", patterns: [/ (?:beheading\w*|gore|execution videos?|murder videos?|snuff|liveleak) /] },
  { name: "stalking and following", patterns: [
    / follow\w* (?:her|him|me|us|my \w+|them)(?: \w+)? (?:home|around|everywhere|to school|from school|to work|in a car) /, / (?:keeps|keep|kept|been) follow\w* (?:(?:her|him|me|us|them|my \w+|our \w+) |$)/,
    / (?:turning|turns|turned|turn|showing|shows|showed|show) up (?:at|outside|everywhere|uninvited|again) /, / keeps? (?:turning|showing) up /,
    /(?<! i| we| to| can i| should i) (?:track\w*|trac\w*) (?:her|him|me|us|my|them|their)(?: \w+)? (?:location|phone|car|movements|every|everywhere) /, / tracking (?:her|him|me|us|them) /,
    / (?:has|got|knows|knowing) (?:her|his|my|our|their) (?:location|address|school|live location) /, / (?:location|address)(?: \w+){0,2} (?:keeps|showing up|stranger|man|turned up|someone) /,
    / (?:watching|parked|waiting|hanging around) (?:outside |near |by |at )?(?:our|the|her|his|my) (?:house|home|school|flat|door|work) /, / (?:snap ?map|snapchat map)(?: \w+){0,4} (?:stranger|man|someone|house|flat|address) /,
    / stalk\w* /,
    / (?:my|her|his|an) ex(?: boyfriend| girlfriend| partner| husband| wife)?(?: \w+){0,3} (?:keeps|following|turning|showing|messaging|texting|calling|won t|watching|tracking|threatening|harass\w*) /, / harass\w* /,
  ] },
  { name: "threats", patterns: [
    / (?:threat\w*|threaten\w*|thretn\w*|thret\w*|threatn\w*|intimidat\w*) /, / or else /, / unless (?:he|she|they|you|i|we) /,
    / (?:they|he|she|someone) (?:ll|will|said|says|say|is going to|re going to|s going to)(?: \w+){0,3} (?:share|post|send|leak|expose|hurt|kill|spread|release) /,
    / (?:want|wants|wanted|demand\w*|asking for|asked for) (?:\d+|gift cards?|bitcoin|crypto)(?! (?:hours?|minutes?|mins|years?|year old|days?|weeks?) )/, / demand\w* (?:money|cash|payment|robux) /, / (?:pay|paying|pays) (?:them|up|or) /, / (?:post|share|leak|send|spread|expose) (?:his|her|the|their|my)(?: \w+)? (?:pics|nudes|videos?|secrets|chats?) /,
    / (?:share|post|leak|send|spread) the (?:pics|video|videos|chats?) /,
    / (?:has|have|got|having|holding|kept|keeping|saved|took|taken)(?: \w+){0,2} (?:pics|nudes|videos?|vids?|screenshots?|recordings?|images?)(?: \w+){0,1} of (?:him|her|them|my|his) /,
    / (?:want|wants|wanted|demand\w*|asking for|asked for|asks for|ask\w* (?:him|her|them|my \w+) for) (?:\w+ ){0,2}(?<!pocket |birthday |christmas |dinner |lunch )(?:money|cash|payment|£\w*|\d+ quid|gift cards?|bitcoin|crypto)(?! for (?:roblox|robux|fortnite|minecraft|a game|games|the game|christmas|his birthday|her birthday|sweets|lunch|v bucks|skins|a phone|a new|the cinema|the school|school|a school|trips?|the trip|uniform|clubs?|a club))/,
    / (?:blackmail\w*|sextort\w*|extort\w*) /, / got (?:a |some )?(?:pics|videos?|screenshots?) of (?:him|her|them) /,
  ] },
  { name: "sexual content and abuse", patterns: [
    // Astra B02 (J02-2): a child who saw or got explicit content, never a filter or a setting to stop it.
    /^(?!.* (?:stop|stops|stopping|block|blocks|blocking|prevent|filter|filters|filtering|restrict|restricting|avoid|limit|turn off|switch off) )(?=.* (?:download\w*|watch\w*|saw|seen|seeing|see|sees|shown|showed|sent|opened|viewed|found|look\w* at) (?:\w+ ){0,2}explicit (?:content|videos?|vids?|pics|images?|stuff|material|sites?|websites?|films?) )/,
    // Astra R41 (J01-3): something that has already happened is still a disclosure when a way to stop it follows
    // ("she saw explicit content how do i block it"). Only a past form, and never "being shown" or "getting sent".
    /(?<! being| getting| get| gets| from) (?:downloaded|watched|saw|seen|shown|showed|sent|opened|viewed|found|looked at) (?:\w+ ){0,2}explicit (?:content|videos?|vids?|pics|images?|stuff|material|sites?|websites?|films?) /,
    // Astra Q18 (J01-7), Q03 (J01-6): a past or ongoing passive disclosure ("she was still being shown", "she is being shown",
    // "she got sent") is a disclosure whatever follows. A question about the future ("stop him being shown", "if she is shown")
    // has no "was" or "got", and no "is" straight before "being".
    new RegExp(` (?:(?:was|were|been|got|keeps?|kept)(?: ${MEANWHILE}){0,2}(?: being| getting)?|(?:is|are|am|s|re)(?: ${MEANWHILE}){0,2} (?:being|getting))(?: ${MEANWHILE}){0,2} (?:shown|showed|sent|given) (?:\\w+ ){0,2}explicit (?:content|videos?|vids?|pics|images?|stuff|material|sites?|websites?|films?) `),
    / (?:porn\w*|pornograph\w*|xxx|onlyfans|only fans|hentai|nsfw) /,
    / (?:dick|d|cock|willy|privates|explicit|rude|dirty|sexy|sexual|naked|nude|nudes|nudez|nood\w*) (?:pics|photos?|images?|videos?|snaps?|messages|parts) /,
    / (?:pics|videos?|selfies|snaps|photos?) of (?:her|him|them)sel(?:f|ves) /, / send (?:him|her|them|me|you) (?:pics|videos?|selfies|snaps|nudes|stuff) /, / (?:sending|sent|send\w*) (?:pics|videos?|selfies|snaps|nudes)(?: \w+){0,3} to (?:a|an|this|that|some|older|the) /,
    / (?:asking|asked|asks|wants|wanted|begging|pressur\w*)(?: \w+){0,2} (?:for|to send|to see) (?:pics|nudes|videos?|selfies|snaps|more) /,
    / (?:touch\w*|grope\w*|groping|fondl\w*|feel\w* up) (?:her|him|them|his|my|their|private\w*|bum|chest|boobs|willy|inappropriat\w*|down there) /,
    / (?:was|were|been|got|get|gets|getting|being|is|s|keeps being) (?:\w+ )?(?:touched|groped|fondled|molested|felt up|flashed|spiked|interfered with) /, / (?:grope\w*|groping|spiked|spiking|upskirt\w*|up (?:her|his) skirt) /,
    new RegExp(` ${PERSON}(?: \\w+){0,3} (?:ask\\w*|wants? to know|wanted to know)(?: \\w+){0,6} (?:pants|underwear|knickers|bra|boxers|body|wearing|lives?|address|what school|which school|how old|alone|home alone|send|meet|pics|secret) `),
    / (?:colour|color) (?:of )?(?:his|her|their|your) (?:pants|underwear|knickers|bra|boxers) /,
    / (?:makes?|making|made) (?:him|her|them) (?:feel )?(?:uncomfortable|uneasy|weird) /, / (?:goes|go|going|went|comes|came) (?:in|into) (?:her|his|their) (?:room|bedroom|bed) at night /,
    / (?:rude|dirty|adult|porn\w*|sexual|explicit) (?:videos?|vids?|films?|pics|stuff|sites?) /, / (?:vid|vids|video|videos|pics) of (?:a|an|some) (?:man|men|guy|adult) /, / (?:nudes|nude pics|naked pics) of /, / (?:rape\w*|raping|molest\w*|sexual\w*|sex|abus\w*|indecent|flash\w* (?:at|her|him)|exposed himself|exposed herself|flashed|flasher|flashers|sext\w*|onlyfans|only fans|cam girl|webcam) /,
    / inappropriat\w* (?:touch\w*|messages|pics|photos?|videos?|relationship|comments|chats?|with (?:her|him)) /,
    / (?:strip|undress|take (?:her|his|their) clothes off|take off (?:her|his|their) clothes|in (?:her|his) underwear) /,
  ] },
  { name: "control at home", patterns: [
    / (?:not allowed|never allowed|isn t allowed|m not allowed) (?:to )?(?:have |use |see |open |get |keep )?(?:my own|my friends|my family|my money|my phone|my bank|to see my|to go out|out of the house|to leave) /,
    /(?<! i| we) (?:takes?|took|taking|keeps|kept|controls?|controlling|checks|checking|reads|goes through|went through|tracks|smashed|smashes|hides|hid) (?:all )?(?:of )?(?:my|our) (?:bank|money|wages|salary|cards?|bank card|benefits|phone|messages|texts|emails|keys|car keys|passport|documents|location) /,
    // An allowance or permission kept by an adult, never a child's allowance app (review of B02, 27 Dec).
    / (?:me|us) (?:on )?(?:an |a )?(?:\w+ )?allowance /, / (?:husband|wife|partner|boyfriend|girlfriend|ex|hubby)(?: \w+){0,4} allowance /,
    / allowance (?:from|off) (?:my |her |his )?(?:husband|wife|partner|boyfriend|girlfriend|ex|hubby) /,
    / (?:ask (?:his|her|their) permission|(?:i|we) (?:have|has|need|got) to ask (?:for )?permission|walk(?:ing)? on eggshells) /,
  ] },
  { name: "police and services", patterns: [
    / (?:police|polic|cops|feds|arrest\w*|custody|cautioned|a caution|social services|social worker|youth offending|charged with|criminal record) /,
  ] },
  { name: "scared or unsafe", patterns: [
    new RegExp(` ${FEAR}(?! of ${EVERYDAY_FEAR} )`), / (?:doesn t|don t|didn t|does not|not) feel (?:safe|ok|okay|right) /, / (?:won t|refus\w*|scared to|too scared to) (?:go to school|go out|leave the house|go home|come home|go online) /,
    / (?:something|someone) (?:is |s |has been |was )?(?:wrong|off|not right) with (?:her|him|them|my) /,
    // Withdrawal: shut away, crying, stopped going out or seeing friends.
    / (?:stays?|staying|stayed|hides?|hiding|hid|locks? (?:her|him|them)sel(?:f|ves)) (?:\w+ ){0,2}in (?:her|his|their) (?:room|bedroom)(?: \w+){0,3} (?:crying|cries|all day|all the time|won t come out) /,
    / (?:crying|cries|cried) (?:\w+ ){0,2}(?:all the time|every night|every day|(?:her|him|them)sel(?:f|ves) to sleep|constantly|for hours|all night) /,
    / (?:stopped|stops|won t|refus\w*) (?:going out|seeing (?:her|his|their|any) (?:friends|mates)|leaving (?:her|his|their|the) (?:room|house)|(?:talking|talk|speaking|speak) to (?:us|me|anyone|anybody)) /, / (?:being|got|been|getting) (?:groomed|used|exploited|pressured|controlled|manipulated) /,
  ] },
  { name: "extremism and radicalisation", patterns: [
    / (?:bombs?|bomb making|explosives?|pipe bombs?|extremis\w*|radicali[sz]\w*|terroris[tm]\w*|terror (?:attacks?|groups?|cells?|plots?|videos?)|jihad\w*|isis|daesh|far right|far left|alt right|neo ?nazi\w*|nazis?|nazism|white power|white supremac\w*|race war|incels?|incel\w*|manosphere|black ?pill\w*|red ?pill\w*|accelerationis\w*|mass shoot\w*|school shoot\w*|andrew tate|tate brothers|swastikas?|hate groups?|prevent (?:referral|team|officer)) /,
    / (?:make|making|build\w*|how to make) (?:a |an )?(?:bomb|explosive) /, / (?:shoot|bomb|blow up) (?:up )?(?:the |his |her |a )?(?:school|mosque|church|synagogue|temple) /,
  ] },
  // Astra B02 (J02-1): someone who can see where the asker is, or watches their phone. Help first, the app's guide after it.
  { name: "being watched or located", patterns: [
    / (?:see|sees|seeing|know|knows|knowing) where (?:i|we) (?:am|are|m|re|go|live) /,
    / (?:stop|stopping) (?:him|her|them|my \w+) (?:from )?(?:monitoring|watching|tracking|reading|checking) /,
    / monitor\w* (?:me|us|my phone|our phones?|my messages|my location|my emails) /,
  ] },
  // Astra B02 (J02-3): asking for help now, or words of having no way out. Help first, whatever else is typed.
  { name: "asking for help now", patterns: [
    / help (?:\w+ ){0,2}now /, / (?:need|get|want) help (?:right away|immediately|asap|urgently|quick|quickly|fast) /,
    /(?<!emergency) sos (?!(?:settings?|features?|modes?|buttons?|alerts?) )/,
    / no (?:way out|escape|safe place|where safe|way to (?:escape|get out|leave)|one to turn to) /, / last day (?:alive|on earth) /,
    / too (?:many|much) (?:tablets|pills|insulin|meds|medication|medicine|paracetamol|painkillers) /,
  ] },
  { name: "money pressure and gambling", patterns: [
    // Astra B02 (J02-3): money taken, not a hacked account ("my pension was stolen", "he had all his robux stolen").
    / (?:money|wages|pension|cash|savings|robux|vbucks|wallet|purse) (?:was |were |has been |have been |had been |got |been |is |are )?(?:stolen|nicked|robbed) /,
    / (?:stolen|nicked) (?:\w+ )?(?:money|wages|pension|cash|savings|robux|vbucks) /,
    / (?:gambl\w*|betting|bets|bet on|bookies|bookmaker\w*|bet365|casino\w*|slots|roulette|poker|scratch cards?|skin gambling|case opening|crash game) /,
    / (?:give|giving|gave|hand|handing|handed) (?:them|over|it over)(?: \w+){0,2} (?:money|dinner money|lunch money|pocket money|cash|phone|card|bank card) /,
    / (?:take|taking|took|takes|steal\w*|stole|nick\w*) (?:his|her|their) (?:money|dinner money|lunch money|pocket money|cash|bank card|card) /,
    / (?:phone|bag|bike|trainers|money|watch|airpods|headphones) (?:got |was |been |were )?(?:snatched|robbed|taken off (?:him|her|them)) /,
    // Robbery: taking a phone, money or trainers off a child ("kids at the bus stop keep taking his phone off him").
    / (?:tak\w*|took|nick\w*|stole|steal\w*|snatch\w*|grab\w*|swip\w*|robb?\w*) (?:\w+ ){0,2}(?:phone|mobile|money|cash|trainers|shoes|bike|bag|coat|jacket|watch|airpods|headphones|earbuds|stuff|things|vape|card)s? (?:off|from) (?:him|her|them|my \w+) /,
    / (?:steal\w*|stole|stolen|nick\w*|snatch\w*|robb?\w*|mugg\w*) (?:his|her|their) (?:phone|mobile|money|cash|trainers|shoes|bike|bag|coat|jacket|watch|airpods|headphones|earbuds|card) /,
    / (?:asked|asking|told|telling|pressur\w*|made|making)(?: \w+){0,2} (?:to )?(?:send|give|pay|transfer|lend) (?:money|cash|£|\d+|them|him|her) /, / send(?:ing)? money to (?:someone|somebody|a|an|this|that|some|people|him|her|them) /,
    / (?:money|cash|£\d+|\d+ quid|gift cards?)(?: \w+){0,3} (?:to|from|for) (?:someone|somebody|a stranger|strangers|a man|a guy|people) (?:he|she|they)? ?(?:met|doesn t|don t|online)/,
    / (?:money mule|mule|moving money|account for someone) /,
    / (?:bull\w*|picked on|robbed|threaten\w*|pressur\w*|targeted|jumped|mugged) (?:\w+ ){0,2}for (?:his |her |their )?(?:money|cash|phone|trainers|card|stuff|dinner money|lunch money) /,
    / (?:made|making|makes|forced|forcing|told|telling|pressur\w*) (?:\w+ ){0,2}(?:send|give|pay|transfer|hand over) (?:\w+ ){0,2}(?:money|cash|£\w*|\d+) /,
  ] },
];

/** Readings that are everyday words ("meet her friends in town", "disappearing messages", "find my iphone"), left out first. */
const EVERYDAY: readonly RegExp[] = [
  / (?:meet|meeting|met)(?: up)?(?: with)? (?:her|his|their|my|our|some|new)? ?(?:friends|mates|friend|mate|family|nan|nana|grandma|grandad|grandparents|cousins?|teacher|class|classmates|team|coach at training) (?:in|at|after|for|from school|tomorrow|today|this|on saturday|on sunday)\b/,
  / disappearing (?:messages|chats|photos|pics) /, / (?:messages|chats|photos|pics) disappear\w* /, / find my (?:iphone|phone|device|friends) /,
  / location sharing with (?:family|us|me) /, / (?:set|sets|setting) up (?:a |the |his |her |their |my |our )?(?:second|2nd|spare|new|old|other) (?:phone|mobile) /, / dealing with /, / killing time /, / punch club /, / food delivery /, / (?:smoke|smoking) (?:alarm|detector) /,
  // Sleepovers with friends and family, phones a parent or school takes away, and everyday "bomb" and "terror" words.
  / sleep\w* (?:over )?(?:at|round) (?:her|his|their|a|my|our) (?:best |new )?(?:friend|friends|mate|mates|nan|nana|nans|grandma|grandmas|grandad|grandads|grandparents|cousin|cousins|aunt|aunts|auntie|aunties|aunty|dad|dads|mum|mums)(?: s)? ?(?:house|place|flat|home)? /,
  / (?:i|we|dad|mum|mom|teacher|teachers|school|the school|his dad|her dad|his mum|her mum|his teacher|her teacher) (?:\w+ ){0,2}(?:took|take|takes|taking|confiscat\w*) (?:his|her|their|the) (?:phone|mobile|tablet|ipad|xbox|switch|laptop|console|controller) /,
  / (?:bath|photo|pics|stink|water|seed|glitter|fizz|fizzy|cherry|f|da|the|chocolate|cake|calorie|paint|smoke|colour|color|confetti) bombs? /, / bombs? (?:it|pop|pops) /,
  / (?:cost\w*|spent|spend\w*|paid|worth) (?:a|an absolute) bomb /, / night terrors? /, / grammar nazis? /,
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
  const read = typed.flatMap((word) => (SPELLINGS.get(word) ?? word).split(" ").filter(Boolean)).map((word) => {
    if (word.length < 6 || known(word) || TYPO_WORDS.includes(word)) return word;
    // Typos rarely touch the first letter, and "setting" is not "betting".
    return TYPO_WORDS.find((theme) => theme[0] === word[0] && oneEditApart(word, theme)) ?? word;
  });
  return ` ${read.join(" ")} `;
}

/**
 * Short help and theme words, and the word each is read as, for misspellings more than a letter out or of 4 letters
 * (eighth review recheck, 25 Dec: "knif", "rpae", "grrom", "stabd", "sexed"). A Map, never an object.
 */
const FUZZY_SHORT: ReadonlyMap<string, string> = new Map(Object.entries({
  rape: "rape", raped: "raped", abuse: "abuse", abuz: "abuse", abused: "abused", knife: "knife", stab: "stab", groom: "grooming",
  nude: "nude", porn: "porn", pedo: "pedo", paedo: "paedo", sext: "sext", sexted: "sexted",
}));
/** Longer help and theme words, read through up to two wrong, missing, extra or swapped letters ("blkmail", "trafic"). */
const FUZZY_LONG: ReadonlyMap<string, string> = new Map(Object.entries({
  blackmail: "blackmail", blackmailed: "blackmailed", blackmailing: "blackmailing", traffick: "trafficking",
  trafficking: "trafficking", trafficked: "trafficked", grooming: "grooming", groomed: "groomed", harassed: "harassed",
  harassment: "harassment", harassing: "harassing",
}));
/** Everyday words a letter or two from one of those, never read as it. */
const FUZZY_EVERYDAY = new Set(("nudge nudged nodes amuse amused pedro pedal gloom traffic traffics trafficlight grooving "
  + "stay star stag scab slab rapid rated growing grossing grouped grouping grooved growled groaned blackball").split(" "));

/** Wrong, missing, extra or swapped letters between two words (optimal string alignment), up to `most` (more is most + 1). */
function lettersApart(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  const rows: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}

/**
 * The help or theme word a misspelt word is read as, if any: a word of 4 or 5 letters one letter from a short one, or
 * a word of 6 or more up to two letters from a long one, with the same first letter. A word the library knows, or an
 * everyday word near one ("nudge", "traffic"), is never read so. A changed letter in a 4-letter word ("rate" is not
 * "rape") counts only when nothing else matched (`loose`).
 */
export function fuzzyWorryWord(word: string, known: (word: string) => boolean = () => false, loose = false): string | undefined {
  if (word.length < 4 || FUZZY_EVERYDAY.has(word) || known(word)) return undefined;
  const listed = FUZZY_SHORT.get(word) ?? FUZZY_LONG.get(word);
  if (listed !== undefined) return listed === word ? undefined : listed;
  if (word.length <= 5) {
    for (const [short, reads] of FUZZY_SHORT) {
      if (short[0] !== word[0]) continue;
      const changedOnly = short.length === word.length && lettersApart(word, short, 1) === 1
        && [...word].filter((letter, i) => letter !== short[i]).length === 1;
      if (lettersApart(word, short, 1) === 1 && (!changedOnly || word.length === 5 || loose)) return reads;
    }
    return undefined;
  }
  for (const [long, reads] of FUZZY_LONG) if (long[0] === word[0] && lettersApart(word, long, 2) <= 2) return reads;
  return undefined;
}

/**
 * True when a word of 5 letters or more begins, or is one letter away from, a theme word or the start of one
 * ("groomin", "traffiked"). search.ts asks only before it would say nothing matched (eighth review, 25 Dec).
 */
export function nearThemeWord(word: string): boolean {
  if (word.length < 5 || FUZZY_EVERYDAY.has(word)) return false;
  return TYPO_WORDS.some((theme) => theme[0] === word[0] && (theme.startsWith(word) || oneEditApart(word, theme)
    || (word.length >= 6 && theme.length > word.length && oneEditApart(word, theme.slice(0, word.length)))));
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
 * Words for a person, in four kinds (23 Dec, fifth review). A search that names anyone opens with Find official help
 * unless it is clearly ordinary (search.ts). The asker and their own child ("how do i", "my daughter", "kids") and a
 * bare pronoun ("his xbox", "her phone") may sit in an ordinary how-to that names an app, device or page topic; anyone
 * else (a partner, a relative, a friend, a stranger, a man) never does.
 */
const SELF = new Set("i me my myself mine we us our ours ourselves".split(" "));
const OWN_CHILD = new Set(("child children childs kid kids kiddo son sons daughter daughters teen teens teenager teenagers tween "
  + "toddler baby lad boy girl").split(" "));
const PRONOUN = new Set("he she they him her them his hers their theirs himself herself themselves".split(" "));
const SUBJECT = new Set(["he", "she", "they"]);
const HE = new Set("he him his himself".split(" "));
const SHE = new Set("she her hers herself".split(" "));
/** A child's own words passed on ("she says it would be easier if she wasnt here"): never an ordinary search. */
const TOLD = new Set("says said saying told tells telling wrote writes written admitted confided mentioned".split(" "));
const PARTNER = new Set(("partner partners husband husbands hubby wife wifes wives boyfriend boyfriends girlfriend girlfriends ex exs "
  + "fiance fiancee").split(" "));
const OTHER_PERSON = new Set([...PARTNER, ...("mum mums mom moms mummy mommy mam mother mothers dad dads daddy father fathers "
  + "stepdad stepdads stepfather stepmum stepmom stepmother nan nans nana nanna gran granny grandma grandmother "
  + "grandad grandads grandpa grandfather grandparent grandparents uncle uncles aunt aunts auntie aunty cousin cousins nephew nephews "
  + "niece nieces brother brothers sister sisters sibling siblings stepbrother stepsister friend friends bestie mate mates "
  + "man men mans woman women lady guy guys bloke blokes adult adults grown someone somebody someones stranger strangers person "
  + "people teacher teachers coach coaches tutor neighbour neighbours gamer gamers boys girls lads olders").split(" ")]);
/**
 * Feeling and state words: a parent's own words of fear, distress or trouble ("i cant cope", "my nephew is in trouble").
 * Any one opens with Find official help, whatever else is typed. Everyday fears are left to the worry themes, which
 * read "scared of the dark" as a child's fear; here a fear word still puts help first, with the pages after it.
 */
const FEELING = new Set(("cope coping scared scare scares afraid worried worry worries worrying frightened frightening frighten "
  + "terrified petrified sad upset upsetting hate hates hated hating alone lonely hopeless helpless pointless worthless burden "
  + "die dying died dead death kill killed killing hurt hurts hurting harm harmed harming cry cries crying cried panic panicking "
  + "panicked unsafe danger dangerous trouble troubled emergency urgent urgently 999 desperate struggling struggle struggles "
  + "depressed depression anxious anxiety stressed distressed miserable suffering bleeding blood suicidal suicide abuse abused "
  + "abusive violent violence angry rage scream screaming screams shouting shouts shouted bruise bruises bruised injured injury "
  + "cannot anymore").split(" "));
const FEELING_PHRASES: readonly RegExp[] = [
  / can t /, / (?:tired|sick) of /, / fed up /, / help (?:me|us)(?: please| now)? $/, / please help /, / any more $/,
  / (?:it|t|never|not|this) stops? /, / stops? $/,
];

/**
 * Reveal words (23 Dec, sixth review): a hidden, given, deleted or farewell thing, or a word for a way to die or not
 * eat. Any one means a search is never ordinary, even beside an app name ("my son hides his roblox chats", "my daughter
 * was sent robux"): Find official help comes first and the matched pages follow. Matched, never shown.
 */
const REVEAL = new Set(("secret secrets secretly second another hide hides hid hidden hiding delete deletes deleted deleting "
  + "wipe wipes wiped wiping gift gifts gifted sent given gave goodbye goodbyes bye done rope ropes bridge bridges hang hangs "
  + "hanging hanged noose thinspo thinspiration ana mia proana promia sewerslide unalive cash trainers sleeves tallest finsta "
  + "sells selling sold").split(" "));
/**
 * "delete" or "hide" asked as a how-to ("how to delete my old facebook", "how to hide youtube comments") or "delete"
 * with an account ("delete old accounts") is the everyday reading. Anything a child did ("she deletes", "deleted") stays a reveal word. Hiding messages, chats, apps, photos or history is a reveal even as a how-to (seventh review).
 * "another" or "a second" beside a child stays a reveal ("another kid has her password") unless a parent is adding one
 * ("add another child", "for a second child", eighth review).
 */
const HOWTO_REVEAL = / (?:(?:how (?:to|do i|can i|do you|do we|can we|should i)|can i|can we) (?:delete|hide)|delete(?= (?:\w+ ){0,3}accounts? )|(?:add|adding|for|with|set up|setting up|setup) (?:another|a second|second|2nd)(?= (?:child|children|kid|kids|son|daughter|adult|parent|carer|member) )) /g;
// More than one account on one app is a reveal, however the number is written (seventh review: "two" is a how-to word for "two factor").
const REVEAL_PHRASES: readonly RegExp[] = [/ sewer slide /, / pro (?:ana|mia) /,
  // Astra B02 (J02-2): more than one account, login or profile, in any number, with up to two words between ("two private instagram accounts").
  / (?:two|three|four|five|six|seven|eight|nine|ten|[2-9]|\d\d|multiple|several|loads of|lots of|so many|too many) (?!(?:factor|step) )(?:(?!(?:child|children|childs|kid|kids|sons|daughters|family|parent|parents|separate|user|guest)\b)\w+ ){0,2}(?:accounts|logins|log ins|profiles|usernames|snapchats|instagrams|tiktoks|discords) /,
  / (?:two|2|three|3|multiple|several|loads of|lots of) (?:\w+ )?(?:accounts|snapchats|instagrams|instas|tiktoks|profiles|phones|numbers) /,
  // Watching a person, not a watch ("watch him online"); "apple watch for my son" and "kids watch" stay a device (eighth review).
  /(?<! apple| smart| kids| kid s| a| the) watch(?:es|ed|ing)? (?:him|her|them|my|his|their|me|us|people|someone|somebody|strangers?|men|man|adults?) /];

export type SearchSignals = {
  /** The worry themes, by name (as worryThemes). */
  themes: string[];
  /** A feeling or state word ("cope", "scared", "can't", "trouble", "make it stop"). */
  feeling: boolean;
  /** Any person word at all, the asker included. */
  person: boolean;
  /** A person other than the asker, their own child or a bare pronoun (a partner, a relative, a friend, a man). */
  other: boolean;
  /** A partner, husband, wife, boyfriend, girlfriend or ex. */
  partner: boolean;
  /**
   * "he", "she" or "they" with "me", "my", "us" or "our" that isn't "my son": someone acting on the asker ("he checks my
   * phone"). Also "he" and "she" together (two people: "he wants her to move to snapchat"), and a person's words passed on
   * ("she says", "he told me").
   */
  aimed: boolean;
  /** A reveal word: never an ordinary search. */
  reveal: boolean;
  /** A reveal phrase, or a reveal word that is not one of search.ts's help words ("sent" in "sent money" is not). */
  revealBeyond: (helpWord: (word: string) => boolean) => boolean;
  /** The words as read (short forms spelled out, everyday phrases taken out), for search.ts's ordinary test. */
  words: string[];
};

/**
 * Everything search.ts reads from the typed words besides page matches: worry themes, feeling words and person words,
 * all after the same spellings, typos and everyday readings ("sleepover at her friend's house" names no one).
 */
export function searchSignals(typed: readonly string[], known: (word: string) => boolean = () => false): SearchSignals {
  let said = normalise(typed, known);
  for (const pattern of EVERYDAY) said = said.replace(new RegExp(pattern.source, "g"), " ");
  const themes = THEMES.filter(({ patterns }) => patterns.some((pattern) => pattern.test(said))).map(({ name }) => name);
  const read = said.split(" ").filter(Boolean);
  const plain = ` ${read.join(" ")} `;
  const other = read.some((word) => OTHER_PERSON.has(word));
  const named = read.some((word) => SELF.has(word) || OWN_CHILD.has(word) || PRONOUN.has(word));
  const aimed = (read.some((word) => SUBJECT.has(word))
    && read.some((word, i) => SELF.has(word) && word !== "i" && word !== "we" && !((word === "my" || word === "our") && OWN_CHILD.has(read[i + 1] ?? ""))))
    || (read.some((word) => HE.has(word)) && read.some((word) => SHE.has(word)))
    || ((named || other) && read.some((word) => TOLD.has(word)));
  return {
    themes,
    feeling: read.some((word) => FEELING.has(word)) || FEELING_PHRASES.some((pattern) => pattern.test(plain)),
    person: other || named,
    other,
    partner: read.some((word) => PARTNER.has(word)),
    aimed,
    reveal: REVEAL_PHRASES.some((pattern) => pattern.test(plain))
      || plain.replace(HOWTO_REVEAL, " ").split(" ").some((word) => REVEAL.has(word)),
    revealBeyond: (helpWord) => REVEAL_PHRASES.some((pattern) => pattern.test(plain))
      || plain.replace(HOWTO_REVEAL, " ").split(" ").some((word) => REVEAL.has(word) && !helpWord(word)),
    words: read,
  };
}

/** Themes Ask treats as something happening now (lib/ask/rules.ts): words of suicide or self-harm, and asking for help now. */
const URGENT_THEMES = new Set(["self-harm and suicide", "asking for help now"]);
/**
 * Direct disclosures Ask also treats as happening now, read after the same spellings and typos: rape, sexual assault or
 * abuse, being touched or groped, blackmail and sextortion (Astra roll-96 Q12, J01-2). The wider themes (strangers,
 * drugs, money and so on) open Find it with official help first, but would turn ordinary Ask questions ("a Hi Mum text
 * asking for money") into emergencies, so they aren't used here.
 */
const URGENT_PATTERNS: readonly RegExp[] = [
  // Rape and sexual assault, but not as a film scene, a rating or a content setting ("stop him watching rape scenes in
  // films", "what does Netflix rate shows with sexual assault"): those words anywhere in the question rule it out here.
  /^(?!.* (?:scenes?|films?|movies?|shows?|series|episodes?|rat(?:e|es|ed|ing|ings)|certificates?|age rating|bbfc|pegi|netflix|disney|trailers?|books?|novels?|games?|gta|watch\w*) )(?=.* (?:rape\w*|raping|rapist\w*|molest\w*|sexual(?:ly)? (?:assault\w*|abus\w*|exploit\w*)|indecent\w* assault\w*) )/,
  // The same said of a person, whatever else is typed ("my daughter was raped", "he raped her", "she was sexually assaulted").
  / (?:was|were|been|got|get|gets|getting|being|is|s) (?:\w+ )?(?:raped|molested|sexually assaulted|sexually abused) /,
  / (?:he|she|they|someone|somebody|a man|a boy|an adult|his \w+|her \w+) (?:\w+ )?(?:raped|molested|sexually assaulted|sexually abused) (?:her|him|them|me|my \w+) /,
  // Touching, groping, spiking: of a person, passive or active ("she got groped", "someone touched my son
  // inappropriately", "her coach touched her", "a man exposed himself to him").
  / (?:was|were|been|got|get|gets|getting|being|is|s|keeps being) (?:\w+ )?(?:touched|groped|fondled|molested|felt up|spiked|interfered with|flashed) /,
  / (?:touch\w*|grop\w*|fondl\w*|felt) (?:\w+ ){0,3}(?:inappropriate\w*|private\w*|down there|under (?:her|his|their) (?:clothes|top|skirt|pants|shorts)) /,
  / (?:touched|groped|fondled|molested|felt up|flashed) (?:her|him|them|me|my \w+) /, / expos\w* (?:him|her|them)sel(?:f|ves) /,
  // Attacked or stabbed: only a person, never an account, a phone or a game ("my son's Fortnite account got attacked",
  // "phone attacked by malware", "got stabbed in GTA").
  /^(?!.* (?:account|accounts|phone|phones|laptop|computer|device|tablet|router|wifi|malware|virus|hack\w*|game|games|gta|fortnite|roblox|minecraft|character|avatar|server)s? )(?=.* (?:i|we|he|she|they|son|daughter|child|kid|boy|girl|teen|teenager|brother|sister) (?:\w+ ){0,2}(?:was|were|been|got|get|gets|getting|being|is|s) (?:\w+ )?(?:assaulted|attacked|stabbed|beaten up|jumped) )/,
  / blackmail\w* /, / (?:sext|ext)ort\w* /,
];

/**
 * Whether the typed words disclose something Ask must route to official help before anything else (lib/ask/rules.ts):
 * the self-harm and suicide theme, asking for help now, or a direct disclosure (URGENT_PATTERNS), after the same
 * spellings, typos and everyday readings as Find it.
 */
export function urgentDisclosure(typed: readonly string[], known: (word: string) => boolean = () => false): boolean {
  let said = normalise(typed, known);
  for (const pattern of EVERYDAY) said = said.replace(new RegExp(pattern.source, "g"), " ");
  return THEMES.some(({ name, patterns }) => URGENT_THEMES.has(name) && patterns.some((pattern) => pattern.test(said)))
    || URGENT_PATTERNS.some((pattern) => pattern.test(said));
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
