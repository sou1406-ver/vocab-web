import { describe, expect, it } from "vitest";
import { scoreLessonAnswers, validateLessonContent } from "../../scripts/lib/lesson-content.mjs";
import lessonOne from "../../content/books/toeic-600/lessons/1.json";
import lessonTwo from "../../content/books/toeic-600/lessons/2.json";
import { bookById } from "./catalog";

const catalog = [
  "adapt",
  "agree",
  "approve",
  "arrange",
  "assign",
  "attach",
  "contact",
  "confirm",
  "deliver",
  "hire",
  "list",
  "print",
].map((text) => ({ id: `id-${text}`, lesson: 1, text, pos: "v", family: [] }));

function question(prompt = "What does the email mention?") {
  return { prompt, options: ["A schedule", "A room", "A ticket", "A refund"], answer: "A schedule" };
}

function fixture() {
  const words = catalog.map(({ id, text }) => ({
    wordId: id,
    pos: "v",
    definitionEn: "make changes at work",
    glossVi: "điều chỉnh công việc",
    examples: [
      { en: `They will ${text} the file today.`, vi: `Họ ${text} hồ sơ hôm nay.` },
      { en: `Please ${text} the form before noon.`, vi: `Hãy ${text} biểu mẫu trước trưa.` },
    ],
  }));
  const families = catalog.slice(0, 6).map(({ id, text }) => ({
    wordId: id,
    forms: [text, `${text}s`, `${text.replace(/e$/, "")}ed`].map((form) => ({
      pos: "v",
      form,
      sentenceEn: `The report uses the word ${form}.`,
      sentenceVi: `Báo cáo dùng từ ${form}.`,
    })),
  }));
  const progressiveForms = ["adapting", "agreeing", "approving", "arranging", "assigning", "attaching"];
  const part5 = families.map(({ wordId, forms }, i) => ({
    prompt: "Please ___ the form before noon.",
    wordId,
    options: [...forms.map(({ form }) => form), progressiveForms[i]],
    answer: forms[0].form,
  }));
  const context = catalog
    .map((_, i) => `On the next business day we will {{${i + 1}}} the old records for our local office.`)
    .join(" ");
  return {
    lesson: 1,
    words: { status: "draft", items: words },
    context: {
      status: "reviewed",
      title: "Office notice",
      passage: context,
      vi: "Thông báo của văn phòng.",
      wordBank: catalog.map(({ id, text }) => ({ wordId: id, form: `${text}s` })),
    },
    families: { status: "draft", items: families, part5 },
    listening: {
      status: "draft",
      part2: [question(), question()].map(({ options, ...rest }) => ({ ...rest, options: options.slice(0, 3) })),
      part3: {
        dialogue: [
          { speaker: "A", text: "Here is the schedule." },
          { speaker: "B", text: "Thanks." },
        ],
        questions: Array.from({ length: 3 }, () => question()),
      },
      part4: { talk: "Please check the schedule for Monday.", questions: Array.from({ length: 3 }, () => question()) },
    },
    reading: {
      status: "draft",
      part6: {
        passage: "{{1}} Here is the schedule {{2}} for next Monday {{3}}.",
        blanks: Array.from({ length: 3 }, () => question()),
      },
      part7: {
        title: "Office announcement",
        document: "The Monday schedule is on the wall.",
        questions: [{ ...question(), kind: "closest-meaning" }, ...Array.from({ length: 4 }, () => question())],
      },
    },
  };
}

describe("lesson content validation", () => {
  it.each([lessonOne, lessonTwo])("validates authored lesson $lesson against TOEIC 600", (lesson) => {
    expect(validateLessonContent(lesson, bookById("toeic-600")!.catalog.words)).toBe(lesson);
  });

  it("accepts complete sections and regular inflections from the lesson catalog", () => {
    const lesson = fixture();
    expect(() => validateLessonContent(lesson, catalog)).not.toThrow();
  });

  it.each([
    [
      "duplicate vocabulary IDs",
      (lesson) => {
        lesson.words.items[1].wordId = lesson.words.items[0].wordId;
      },
      /words/,
    ],
    [
      "an overlong definition",
      (lesson) => {
        lesson.words.items[0].definitionEn = "one two three four five six seven eight nine";
      },
      /definitionEn/,
    ],
    [
      "an overlong gloss",
      (lesson) => {
        lesson.words.items[0].glossVi = "một hai ba bốn năm sáu bảy";
      },
      /glossVi/,
    ],
    [
      "duplicate English examples",
      (lesson) => {
        lesson.words.items[0].examples[1].en = lesson.words.items[0].examples[0].en;
      },
      /examples/,
    ],
    [
      "a repeated context placeholder",
      (lesson) => {
        lesson.context.passage = lesson.context.passage.replace("{{12}}", "{{1}}");
      },
      /context.*placeholder/,
    ],
    [
      "an invalid context inflection",
      (lesson) => {
        lesson.context.wordBank[0].form = "adaptatorium";
      },
      /wordBank/,
    ],
    [
      "an unrelated Part 5 distractor",
      (lesson) => {
        lesson.families.part5[0].options[3] = "adaptatorium";
      },
      /part5/,
    ],
    [
      "two Part 5 blanks",
      (lesson) => {
        lesson.families.part5[0].prompt += " ___";
      },
      /part5/,
    ],
    [
      "an invalid section status",
      (lesson) => {
        lesson.listening.status = "ready";
      },
      /listening.*status/,
    ],
    [
      "one speaker in a Part 3 dialogue",
      (lesson) => {
        lesson.listening.part3.dialogue[1].speaker = "A";
      },
      /dialogue/,
    ],
    [
      "duplicate choices that differ in case",
      (lesson) => {
        lesson.listening.part2[0].options[1] = "a Schedule";
      },
      /part2/,
    ],
    [
      "Part 6 placeholders out of order",
      (lesson) => {
        lesson.reading.part6.passage = "{{2}} then {{1}} then {{3}}";
      },
      /part6.*placeholder/,
    ],
    [
      "Part 7 without a closest meaning question",
      (lesson) => {
        lesson.reading.part7.questions[0] = question();
      },
      /closest-meaning/,
    ],
  ] satisfies [string, (lesson: ReturnType<typeof fixture>) => void, RegExp][])(
    "rejects %s",
    (_name, mutate, error) => {
      const lesson = fixture();
      mutate(lesson);
      expect(() => validateLessonContent(lesson, catalog)).toThrow(error);
    },
  );
});

describe("lesson answer scoring", () => {
  it("scores normalized answers and returns each missed vocabulary ID once", () => {
    const questions = [
      { answer: "A schedule", wordId: "id-adapt" },
      { answer: "A room", wordId: "id-agree" },
      { answer: "A ticket" },
      { answer: "A refund", wordId: "id-agree" },
      { answer: "Approved", wordId: "id-approve" },
    ];
    expect(scoreLessonAnswers(questions, ["  A   SCHEDULE  ", "room", "voucher", "", "approved"])).toEqual({
      correct: 2,
      total: 5,
      wrongWordIds: ["id-agree"],
    });
  });
});
