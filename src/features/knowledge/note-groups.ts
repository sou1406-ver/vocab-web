import { grammarNotes, type GrammarNote } from "./articles";

/** Notes by topic. The short English line is what the card shows large, so a note is recognised at a glance. */
const groups: { title: string; notes: Record<string, string> }[] = [
  {
    title: "Thì của động từ",
    notes: {
      "hien-tai-don": "She works here.",
      "hien-tai-don-va-hien-tai-tiep-dien": "I work / I'm working",
      "qua-khu-don": "We met yesterday.",
      "qua-khu-tiep-dien": "I was sleeping.",
      "hien-tai-hoan-thanh": "I have finished.",
      "noi-ve-tuong-lai": "will / be going to",
      "nhin-dau-hieu-chon-thi": "since, ago, by next week",
    },
  },
  {
    title: "Từ loại",
    notes: {
      "danh-dong-tinh-trang-tu": "a quick answer, quickly",
      "trang-tu-tan-suat": "always, usually, never",
      "chon-dung-loai-tu": "agree, agreement",
      "danh-tu-ghep-va-so-luong": "application form",
      "cap-tu-de-nham": "affect / effect",
    },
  },
  {
    title: "Ghép câu",
    notes: {
      "cau-tieng-anh-gom-nhung-gi": "I drink coffee.",
      "cau-hoi-voi-tu-de-hoi": "Where do you live?",
      "noi-cau-and-but-so-because": "and, but, so, because",
      "chu-ngu-va-dong-tu-hoa-hop": "The list of names is…",
      "lien-tu-hay-gioi-tu": "although / despite",
      "dai-tu-va-menh-de-quan-he": "who, which, whose",
      "cau-dieu-kien": "If it rains, …",
      "tu-noi-cau-part-6": "However, …",
      "cach-doc-part-7": "Dear Mr. Lee, …",
    },
  },
  {
    title: "Dạng động từ",
    notes: {
      "can-could-should-must": "You should rest.",
      "to-v-hay-v-ing": "want to go, enjoy going",
      "bi-dong-va-phan-tu": "was sent, sending",
      "nho-ai-lam-have-get": "have it repaired",
      "de-nghi-va-cau-gia-dinh-trang-trong": "recommend that he be",
    },
  },
  {
    title: "Mạo từ, số lượng, sở hữu",
    notes: {
      "a-an-the-va-so-nhieu": "a book, the books",
      "some-any-much-many": "some, any, much, many",
      "so-huu-va-this-that": "my, mine, this, that",
      "luong-tu-trong-part-5": "each, every, all, most",
    },
  },
  {
    title: "Giới từ",
    notes: {
      "in-on-at": "in May, on Monday, at 9",
      "gioi-tu-hay-gap-trong-toeic": "by Friday, until Friday",
      "cum-tu-di-voi-gioi-tu": "depend on, interested in",
    },
  },
  {
    title: "So sánh và mức độ",
    notes: {
      "so-sanh-hon-nhat": "bigger, the biggest",
      "so-sanh-trong-part-5": "much faster than",
      "too-enough-so-such": "too hot, warm enough",
    },
  },
  {
    title: "Với bạn bè",
    notes: {
      "gonna-wanna-gotta": "I'm gonna go.",
      "cau-noi-voi-ban-be": "What's up?",
      "phan-ung-nhanh": "My bad!",
      "tro-chuyen-xa-giao": "Nice weather, huh?",
      "nho-va-va-tu-choi": "I'd love to, but…",
      "thanh-ngu-tien-va-thoi-gian": "It costs an arm and a leg.",
    },
  },
  { title: "Nhắn tin, mạng xã hội", notes: { "viet-tat-khi-nhan-tin": "BTW, IDK", "tu-long-tren-mang": "no cap" } },
  {
    title: "Ở công sở",
    notes: { "noi-than-mat-o-cong-so": "Thanks for the heads-up!", "hop-online-va-goi-dien": "You're on mute." },
  },
];

export interface NoteCard extends Pick<GrammarNote, "slug" | "title" | "description" | "minutes" | "level"> {
  sample?: string;
}

/** Every note once: a note missing above still gets a card in a last group, so new ones cannot disappear. */
export function noteGroups(slang: boolean): { title: string; notes: NoteCard[] }[] {
  const left = new Map(
    grammarNotes.filter(({ level }) => (level === "tu-long") === slang).map((note) => [note.slug, note]),
  );
  const card = (note: GrammarNote, sample?: string): NoteCard => {
    const { slug, title, description, minutes, level } = note;
    return { slug, title, description, minutes, level, sample };
  };
  const named = groups.map(({ title, notes }) => ({
    title,
    notes: Object.entries(notes).flatMap(([slug, sample]) => {
      const note = left.get(slug);
      left.delete(slug);
      return note ? [card(note, sample)] : [];
    }),
  }));
  const other = { title: "Bài khác", notes: [...left.values()].map((note) => card(note)) };
  return [...named, other].filter(({ notes }) => notes.length > 0);
}
