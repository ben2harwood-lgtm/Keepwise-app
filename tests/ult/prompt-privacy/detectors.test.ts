// Unit tests for each KW022 detector, with cases it should find and cases it should leave alone. Invented text only.
import { describe, expect, it } from "vitest";
import {
  checkPrompt, findAgesAndBirthdays, findFullNames, findHealthWords, findPostcodes, findSchools, findStreetAddresses,
  NEXT_STEP, REPLACEMENTS, replaceFinding,
} from "../../../features/prompt-privacy/logic/check";
import { sliceTextSpan, type TextSpan } from "../../../features/_kit/text-span";

const found = (find: (text: string) => TextSpan[], text: string) => find(text).map((span) => sliceTextSpan(text, span));

describe("UK postcodes", () => {
  it.each([
    ["We live near ZZ99 9ZZ.", "ZZ99 9ZZ"],
    ["Post it to SW1A 1AA please", "SW1A 1AA"],
    ["postcode m1 1ae", "m1 1ae"],
    ["Our area is B33 8TH", "B33 8TH"],
    ["Send to EC1A1BB today", "EC1A1BB"],
  ])("finds %j", (text, detail) => expect(found(findPostcodes, text)).toEqual([detail]));

  it.each([
    "Print it on A4 3rd class paper.",
    "Take vitamin B12 daily.",
    "We have 2 children and a dog.",
    "Use the M25 then the A3.",
    "Level 3 maths homework.",
  ])("leaves %j alone", (text) => expect(found(findPostcodes, text)).toEqual([]));
});

describe("street addresses", () => {
  it.each([
    ["We live at 14 Pretend Road, near the park.", "14 Pretend Road"],
    ["Flat 3a Mill Lane", "3a Mill Lane"],
    ["It is 221 Long Acre Street.", "221 Long Acre Street"],
    ["Our house is on Elm Grove so it is quiet.", "Elm Grove"],
    ["She lives on Oak Avenue with her dad.", "Oak Avenue"],
  ])("finds %j", (text, detail) => expect(found(findStreetAddresses, text)).toEqual([detail]));

  it.each([
    "We walked 3 miles to the park.",
    "Read chapter 2 of the book on the way home.",
    "There are 12 Lego sets in the box.",
    "We live in a quiet town.",
  ])("leaves %j alone", (text) => expect(found(findStreetAddresses, text)).toEqual([]));
});

describe("school names", () => {
  it.each([
    ["My daughter goes to Pretend Primary School.", "Pretend Primary School"],
    ["He started at St Mary's Academy in September.", "St Mary's Academy"],
    ["Riverside Primary has a new head.", "Riverside Primary"],
    ["At Oakfield school they use tablets.", "Oakfield school"],
    ["The Grange School sent a letter.", "Grange School"],
  ])("finds %j", (text, detail) => expect(found(findSchools, text)).toEqual([detail]));

  it.each([
    "She is starting secondary school next year.",
    "My school sent a letter about phones.",
    "Primary school homework is getting harder.",
    "He goes to Sunday school and a Secondary School club.",
    "What do schools say about AI?",
  ])("leaves %j alone", (text) => expect(found(findSchools, text)).toEqual([]));
});

describe("ages and birthdays", () => {
  it.each([
    ["My son is 11 years old.", ["11 years old"]],
    ["Help my 9-year-old with spelling.", ["9-year-old"]],
    ["She is 13.", ["13"]],
    ["Robin turned 12 this week.", ["12"]],
    ["A boy aged 10 in our street.", ["aged 10"]],
    ["He was born on 3 March 2014.", ["born on 3 March 2014"]],
    ["born in 2015, so a summer baby", ["born in 2015"]],
    ["Her birthday is 4th May.", ["birthday is 4th May"]],
    ["He is in Year 7.", ["Year 7"]],
  ])("finds %j", (text, details) => expect(found(findAgesAndBirthdays, text)).toEqual(details));

  it.each([
    "The answer is 12.",
    "It is 9.",
    "The film is 90 minutes long.",
    "Plan a party for 8 children.",
    "Apps for children aged 11 to 12.",
    "Plans for the year 2027.",
    "Buy 3 apples and 2 pears.",
  ])("leaves %j alone", (text) => expect(found(findAgesAndBirthdays, text)).toEqual([]));
});

describe("health and medical words", () => {
  it.each([
    ["He has ADHD and takes medication.", ["ADHD", "medication"]],
    ["She is autistic and has an EHCP.", ["autistic", "EHCP"]],
    ["We are waiting for a diagnosis from CAMHS.", ["diagnosis", "CAMHS"]],
    ["He has asthma and a nut allergy.", ["asthma", "allergy"]],
    ["Our GP said it might be OCD.", ["GP", "OCD"]],
    ["She has dyslexia.", ["dyslexia"]],
    ["He has been anxious since the move.", ["anxious"]],
  ])("finds %j", (text, details) => expect(found(findHealthWords, text).sort()).toEqual([...details].sort()));

  it.each([
    "Please add the dates to the calendar.",
    "Send the gp to the next level.",
    "Help me write a cheerful birthday card.",
    "Our sentence uses odd words.",
  ])("leaves %j alone", (text) => expect(found(findHealthWords, text)).toEqual([]));
});

describe("full names", () => {
  it.each([
    ["Robin Example is 11.", ["Robin Example"]],
    ["Please write to Mrs Patel about the trip.", ["Mrs Patel"]],
    ["Ask Jamie Lee Example to the party.", ["Jamie Lee Example"]],
    ["This is about Sam Pretend's homework.", ["Sam Pretend"]],
    ["Dear Alex Sample, thank you.", ["Alex Sample"]],
  ])("finds %j", (text, details) => expect(found(findFullNames, text)).toEqual(details));

  it.each([
    "Help me plan a party on Saturday.",
    "We watched YouTube and played Minecraft on Christmas Day.",
    "My son likes Roblox.",
    "We live in the United Kingdom.",
    "Robin likes football.",
    "She goes to Pretend Primary School.",
    "We live on 14 Pretend Road.",
    "Happy Birthday to you.",
    "How do I set up Family Link and Screen Time?",
  ])("leaves %j alone", (text) => expect(found(findFullNames, text)).toEqual([]));
});

describe("the parent's test", () => {
  const text = "Robin Example is 11 and goes to Pretend Primary School. He has ADHD. We live at 14 Pretend Road, ZZ99 9ZZ. "
    + "Email parent@example.test or ring 07700 900123.";

  it("finds every identifying detail, not only the email and phone", () => {
    const result = checkPrompt(text);
    if (result.status !== "complete") throw new Error("Expected a complete check");
    expect(result.findings.map((finding) => [sliceTextSpan(text, finding), finding.labels])).toEqual([
      ["Robin Example", ["Possible full name"]],
      ["11", ["Age or birthday"]],
      ["Pretend Primary School", ["School name"]],
      ["ADHD", ["Health or medical detail"]],
      ["14 Pretend Road", ["Street address"]],
      ["ZZ99 9ZZ", ["UK postcode"]],
      ["parent@example.test", ["Email address"]],
      ["07700 900123", ["Possible UK phone number"]],
    ]);
  });

  it("swaps a detail for a general word", () => {
    const result = checkPrompt(text);
    if (result.status !== "complete") throw new Error("Expected a complete check");
    const school = result.findings[2];
    expect(replaceFinding(text, school, REPLACEMENTS[school.labels[0]])).toContain("goes to a school in our town.");
  });

  it("has a replacement and a next step for every label", () => {
    expect(Object.keys(REPLACEMENTS).sort()).toEqual(Object.keys(NEXT_STEP).sort());
    expect(Object.keys(REPLACEMENTS)).toHaveLength(12);
  });
});
