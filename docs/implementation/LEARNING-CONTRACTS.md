# Lõi học: phần đã sửa và phần cần chốt

Ngày 25/10/2026. Đọc tài liệu này để phân biệt thay đổi đã chạy với đề xuất cho bước tiếp theo. Đây là phần bổ sung cho [SINGLE-APP.md](SINGLE-APP.md).

## 1. Đã làm: Question tách theo kind

`src/domain/types.ts` dùng union cho các kind đang hoạt động:

| Dạng             | Dữ liệu riêng                                            | Hành vi hiện có                                       |
| ---------------- | -------------------------------------------------------- | ----------------------------------------------------- |
| meaning          | options bắt buộc                                         | Chọn một nghĩa                                        |
| cloze            | Không có danh sách đáp án chọn                           | Nhập từ còn thiếu                                     |
| recall           | Không có danh sách đáp án chọn                           | Nhập từ từ gợi ý nghĩa                                |
| cloze-choice     | options và sourceId/sourceVersion bắt buộc               | Chọn đáp án cho câu khuyết biên soạn sẵn              |
| word-form-choice | options và sourceId/sourceVersion bắt buộc               | Chọn dạng từ; ít nhất ba lựa chọn cùng gốc/family     |
| word-form        | Không có đáp án chọn; sourceId/sourceVersion optional    | Gõ dạng từ trong câu khuyết kèm từ gợi ý              |
| build            | answer là mảng mảnh đúng thứ tự; tiles là ngân hàng mảnh | Ghép gốc + phụ tố theo nghĩa Việt và từ loại          |
| synonym-choice   | options bắt buộc; direction optional                     | Chọn đồng nghĩa hoặc trái nghĩa có nhãn rõ ràng       |
| synonym-context  | options bắt buộc; target/direction optional              | Chọn gần nghĩa trong câu giữ nguyên, gạch chân từ gốc |
| match            | groupId/sourceId/sourceVersion optional                  | Sáu question riêng hiện chung một bảng nối từ         |
| listen-choice    | options; sourceId/sourceVersion optional                 | Nghe phát âm rồi chọn từ                              |
| listen-type      | sourceId/sourceVersion optional                          | Nghe phát âm rồi gõ bằng ô chữ                        |

Các kind cùng có wordId, prompt và answer. Answer của Build là mảng chuỗi; các dạng khác giữ chuỗi như cũ. Hai kind nghe `listen-choice`/`listen-type` dùng prompt tiếng Việt cố định, answer là từ tiếng Anh, metadata nguồn optional. Khi triển khai một dạng, thêm nhánh union riêng và validator tương ứng; không nhét pairs/audio/tokens vào prompt.

Để tương thích tab đang chạy bản schema 2, generator vẫn ghi `options: []` cho câu nhập chữ. Type chỉ cho phép mảng rỗng ở hai nhánh này; validator nhận cả mảng rỗng và trường bị lược bỏ. Options có nội dung ở cloze/recall hoặc kind chưa hỗ trợ bị từ chối. Đây là trường tương thích, không phải danh sách lựa chọn của câu nhập chữ.

Đã thêm `word-choice`: nghĩa Việt → chọn từ Anh, dùng options như meaning nhưng lưu kind riêng. Tại mỗi bài có lượt “Luyện chọn nghĩa / chọn từ” cho tối đa sáu từ, hai hướng mỗi từ; lượt kế tiếp luân phiên nhóm từ để phủ cả bài. Dùng data V1, loại distractor trùng hoặc có quan hệ synonym/family/nghĩa chồng đã biết; chưa coi đó là bảo đảm ngữ nghĩa tuyệt đối cho mọi nghĩa đa nghĩa. Lượt chạy practice và không tăng bậc ôn.

## 2. Đã làm: event mới giữ ngữ cảnh câu hỏi

Ngoài kết quả/assisted/mode đã có, đáp án mới lưu:

| Field            | Ý nghĩa                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| questionKind     | meaning, word-choice, cloze, recall, cloze-choice, word-form-choice, word-form, build, synonym-choice, synonym-context, match, listen-choice hoặc listen-type |
| questionId       | sessionId:index; định danh lần xuất hiện câu hỏi trong lượt                                                                                                   |
| contentVersion   | Luôn là phiên bản catalog của session cho mọi kind                                                                                                            |
| skill            | vocabulary cho các dạng đang triển khai                                                                                                                       |
| scoringVersion   | 6 cho mọi event mới, gồm từng cặp Match. Vẫn đọc các version lịch sử 1–5.                                                                                     |
| sourceQuestionId | ID câu nguồn cho hai dạng biên soạn, dạng v1:part5:bài:số-câu                                                                                                 |
| sourceVersion    | Phiên bản gói câu biên soạn, tách khỏi contentVersion                                                                                                         |
| hintCount        | Số vị trí chữ đã lộ trong câu, kể cả từ lượt học mở trước khi có menu                                                                                         |
| hintKinds        | Danh sách loại gợi ý đã dùng theo thứ tự. Event v6 ghi mảng rỗng khi không dùng gợi ý.                                                                        |
| hintLimit        | floor(số chữ cái của đáp án × 0.3), không có mức tối thiểu                                                                                                    |

questionId định danh lần xuất hiện trong session; sourceQuestionId liên kết câu nguồn xuyên session cho cloze-choice/word-form-choice/word-form/build. Chưa lưu toàn bộ câu hỏi hoặc câu trả lời người dùng trong event; do đó chưa đủ để phân tích cụ thể từng distractor sau khi session cũ được thay.

Các field mới optional trong type lưu trữ để đọc event cũ; đường ghi mới luôn điền đầy đủ. Validator kiểm tra giá trị khi field có mặt. Không tự đoán kind/skill của event lịch sử từ từ vựng hoặc mode. Nếu thống kê theo dạng về sau, event thiếu kind nằm trong nhóm “không xác định”.

Giữ ID event cũ và quy tắc chống tính trùng. Không đổi lịch ôn, box/dueAt, fingerprint catalog, database IndexedDB hoặc snapshot schemaVersion. Backup cũ/session đang học tiếp tục đọc được; dữ liệu cũ không bị ghi lại chỉ để điền metadata.

## 3. Đã chốt thiết kế: hai kỹ năng và Match practice

Thiết kế chỉ có hai kỹ năng, không tách skill theo từng dạng bài (đã triển khai, xem cuối mục):

- **Nhận biết:** chọn đáp án, gồm chọn nghĩa/chọn từ và điền chỗ trống chọn đáp án.
- **Tự nhớ:** gõ đáp án bằng ô chữ.

Word form và nghe cũng phân theo cách trả lời: chọn thuộc nhận biết, gõ thuộc tự nhớ. Hai kỹ năng dùng khóa tiến độ itemId + skill, có box/dueAt/policyVersion riêng.

Dạng bài và kênh nghe vẫn được ghi riêng để thống kê; không tạo thêm skill listening hoặc word-form trong thiết kế này. Có gợi ý/lộ đáp án thì giữ cờ assisted, không tính như tự nhớ độc lập.

**Match theo chủ đề thuộc practice:** chỉ ghi kết quả từng cặp, không tăng box, không đổi dueAt/reviewedDay và không đánh dấu từ đã thuộc. Một lượt Match không được làm biến mất từ đang đến hạn ôn. Không quy điểm cả sáu cặp thành một câu trả lời của một từ.

Khi triển khai hai kỹ năng, cần migration có version và test backup/two-tab. Tiến độ cũ đang trộn nhiều dạng nên không thể suy ra hai box riêng: giữ dữ liệu gốc làm mốc tương thích, không sao chép box cũ sang cả hai kỹ năng và không đoán skill của event thiếu thông tin.

**Đã làm (2026-11-03), không đổi schema:** lịch hai kỹ năng được tính lại từ nhật ký event có `questionKind` (`src/domain/skills.ts`); snapshot vẫn schemaVersion 2, event vẫn ghi `skill: "vocabulary"`, `WordProgress` một bậc vẫn được cập nhật như cũ để bản cũ/đồng bộ đọc đúng. Không cần migration, không ghi thêm field.

- Phân loại: chọn (meaning, word-choice, cloze-choice, word-form-choice, synonym, listen-choice, build, match) là Nhận biết; gõ (recall, cloze, word-form, listen-type) là Tự nhớ. Event thiếu kind bị bỏ qua, không đoán.
- Mỗi kỹ năng dùng đúng luật lịch cũ: câu learn đầu tiên → bậc 1; review đúng hạn tăng bậc, sai/có trợ giúp về bậc 1; mỗi từ + kỹ năng tính tối đa một review/ngày; practice không đổi lịch.
- Mỗi ngày một từ chỉ ôn một kỹ năng (người dùng chốt): kỹ năng đến hạn sớm nhất được hỏi; kỹ năng kia chờ ngày sau. Hoà thì ưu tiên kỹ năng chưa từng kiểm tra.
- Từ chưa có lịch sử theo kỹ năng (dữ liệu cũ/nhập) giữ lịch một bậc cũ và ôn bằng câu gõ như trước.
- Từ bắt đầu từ ngày chuyển (`TWO_SKILL_SINCE` = 2026-11-03 giờ VN): kỹ năng còn thiếu đến hạn một ngày sau khi bắt đầu. Từ cũ hơn: kỹ năng còn thiếu không tính “đến hạn”, mà được lồng lặng lẽ tối đa 3 từ vào mỗi lượt ôn (người dùng chốt); không lồng vào lượt học từ mới vì lượt đó có thẻ giới thiệu từ.
- Lượt ôn tạo một câu/từ theo kỹ năng đã chọn (`beginSkillReview`): Nhận biết luân phiên chọn nghĩa/chọn từ; Tự nhớ luân phiên điền câu (nếu ví dụ có từ)/gõ từ theo nghĩa.
- “Nhớ ổn định” khi cả hai kỹ năng đạt bậc 5 (người dùng chốt); từ chưa có lịch sử kỹ năng dùng bậc cũ. Thư viện vẫn hiện nhãn theo bậc cũ.

### Các dạng bài đã chốt

| Số  | Dạng giữ lại         | Phạm vi                                                                     |
| --- | -------------------- | --------------------------------------------------------------------------- |
| 1   | Gõ ô chữ             | Gộp Hint/Recall; đề là nghĩa Việt hoặc câu có chỗ trống                     |
| 2   | Điền chỗ trống       | Chọn đáp án trong ngữ cảnh (Cloze)                                          |
| 3   | Chọn nghĩa / chọn từ | Gộp Meaning/Choice; lưu hướng hỏi                                           |
| 4   | Dạng từ              | Gộp Formation/FormationChoice/FormFix; mức chọn và gõ, phân biệt đề sửa lỗi |
| 5   | Build                | Ghép gốc + phụ tố, dùng cả word family                                      |
| 6   | Đồng nghĩa           | Gộp Synonym/SynonymSentence; kiểm tra nghĩa trong ngữ cảnh                  |
| 7   | Match                | Ghép theo chủ đề, practice không tăng box                                   |
| 8   | Nghe                 | Nghe rồi chọn hoặc gõ; làm lại phần phát âm trước                           |

**Thứ tự triển khai:** theo số thứ tự trong bảng, 1 → 8.

`LetterSlotsInput` đã được tạo ở `src/components/LetterSlotsInput.tsx` và dùng cho recall/cloze nhập chữ hiện có. Dùng một input native với các ô hiển thị để hỗ trợ dán văn bản, chọn/xóa, phím mũi tên, Enter, bấm ô để sửa và cụm có khoảng trắng; giữ label/focus và bố cục mobile. Phần nhập dư vẫn hiện để sửa, không bị cắt theo độ dài đáp án. Các ô không hiện sẵn chữ đáp án.

Component này đã dùng cho mức gõ dạng từ; đã dùng thêm cho nghe gõ từ. Đây là component nhập đáp án, không phải một skill riêng. Các dạng trong bảng chưa được triển khai đầy đủ; mục 1 mô tả code đang chạy. `cloze` vẫn là nhập chữ, còn `cloze-choice` là dạng chọn mới. Chưa migrate lịch ôn sang hai skill.

`LetterSlotsInput` nhận prop `revealed` để khóa các vị trí chữ đã lộ. Hạn mức chung của chữ ngẫu nhiên, tiền tố và hậu tố là `floor(số chữ cái × 0.3)`, chỉ tính chữ cái Unicode và mỗi vị trí mới một lần. Chữ ngẫu nhiên giữ thứ tự theo seed của câu và luôn chừa ít nhất một chữ chưa lộ. Dùng thêm chữ ngẫu nhiên sau hạn mức thì câu là assisted. Tiền tố hoặc hậu tố không dùng được nếu vượt hạn mức còn lại hoặc sẽ lộ toàn bộ chữ.

Recall, cloze và gõ dạng từ dùng chung một lượt miễn phí cho gợi ý ngữ nghĩa đầu tiên. Ví dụ khác che từ đích bằng `___`, định nghĩa tiếng Anh và từ đồng nghĩa lấy từ nghĩa được học. Gợi ý ngữ nghĩa thứ hai trở đi tính assisted. Nghe phát âm từ đích và loại hai lựa chọn sai trong câu có bốn lựa chọn cần xác nhận, sau đó tính assisted. Nghe lại trong bài nghe không tính gợi ý. Xem lại từ hoặc xem đáp án vẫn đặt cờ hỗ trợ.

Session schema 2 lưu `hints?: StudyHint[]` theo thứ tự sử dụng. `example`, `definition` và `synonym` lưu nguyên văn gợi ý, `letter` lưu vị trí, `prefix` và `suffix` lưu các vị trí, `eliminate` lưu hai lựa chọn đã loại, còn `pronunciation` dùng đáp án tiếng Anh trong câu đã lưu. Chỉ hiện gợi ý sau khi ghi thành công, giữ qua feedback và reload, rồi xóa khi chuyển câu. Session cũ thiếu hints tiếp tục dùng `revealed` và `peeked`.

Event mới ghi `scoringVersion: 6`, `hintKinds`, `hintCount` và `hintLimit`. Chỉ số chữ và cờ assisted từ session cũ vẫn được giữ khi trả lời. Event 1–5 thiếu `hintKinds` vẫn hợp lệ và giữ cách replay cũ. Practice và Match giữ lịch ôn hiện tại. Tên IndexedDB, ID từ, ID event và fingerprint catalog giữ nguyên.

## 4. Đề xuất: nội dung bài tập tải theo bài

Builder đưa words/lessons/topics vào catalog lõi. Examples/synonyms/antonyms vẫn có; mỗi mục family hiện giữ `{text, pos, meaning, parts}` lấy từ `data/generated/word-details`, bao gồm thứ tự các mảnh gốc. Khi nguồn thiếu parts, builder ghi mảng rỗng, không tự tách hoặc đoán phụ tố.

**Bước dữ liệu trước Build đã triển khai:** `Word.family[].parts` là field optional kiểu `string[]`. Validator đọc được custom word/backup cũ không có field này, không tự thêm field vào dữ liệu cũ; nếu có thì phải là mảng chỉ gồm chuỗi. Snapshot vẫn schemaVersion 2, giữ ID từ/event và lịch ôn. Riêng việc khôi phục nội dung family.parts được phép đổi fingerprint catalog; không ghi lại contentVersion của session/event cũ. Catalog sinh lại có 982 mục family gồm từ hai mảnh trở lên (không phải 982 từ duy nhất); 166/600 từ chính có parts từ hai mảnh trở lên.

**Build đã triển khai từ catalog:** mỗi mục family có ít nhất hai mảnh khác nhau và đủ text/meaning/pos tạo một câu `build`. Câu có prompt là nghĩa Việt kèm từ loại của chính dạng từ, answer là mảng parts đúng thứ tự, tiles là parts cộng đúng một prefix và hai suffix nhiễu từ `data/generated/affixes.json`. `AFFIX_GROUPS` và `RARE_AFFIXES` được port từ `main:src/lib/data.ts` theo bộ lọc `main:src/lib/quiz.ts`: loại mảnh đáp án, mọi biến thể cùng nhóm và phụ tố hiếm khỏi pool nhiễu. Tiles luôn khác nhau; câu có parts trùng hoặc dữ liệu không đủ bị bỏ. ID nguồn là `build:<wordId>:<form>` với form chuẩn hóa chữ thường; chỉ giữ một câu cho mỗi ID.

Build được sinh khi mở lượt practice qua nút “Ghép từ” ở trang bài; ẩn nút nếu không có câu. Xáo tiles và chọn nhiễu bằng seed session ID + sourceId. Lưu tiles trong câu nên reload giữ thứ tự; retry giữ câu/parts và xáo tiles theo session mới. Thêm dạng này không đổi catalog/fingerprint hoặc sinh gói bài mới.

`form`, `sourceId`, `sourceVersion` của Build là metadata optional; generator mới luôn ghi, sourceVersion bằng phiên bản catalog. Feedback giữ input dạng chuỗi để đọc dữ liệu cũ, thêm `selectedParts?: string[]` lưu các mảnh đã chọn sau khi trả lời. Lựa chọn chưa submit là state giao diện. Chấm bằng so sánh mảng đúng thứ tự, không chỉ nối ra cùng chữ; feedback hiện từ hoàn chỉnh theo form. Build chỉ chạy practice. Event mới ghi scoringVersion 6, hintKinds rỗng và hintCount/hintLimit bằng 0. Validator tiếp tục nhận snapshot schema 2 và feedback cũ thiếu selectedParts. Giữ nguyên database, ID từ/event và lịch ôn.

Kiểm tra dữ liệu nguồn hiện tại:

| File           | Dung lượng thô hiện tại | Trạng thái                             |
| -------------- | ----------------------- | -------------------------------------- |
| exercises.json | 288.743 byte            | Có lessons và reviews                  |
| everyday.json  | 54.592 byte             | 150 mục                                |
| affixes.json   | 12.362 byte             | Từ điển phụ tố                         |
| ets.json       | 3 byte                  | Mảng rỗng; chưa có bộ ETS để phát hành |

Hướng nạp đề xuất: manifest nhỏ gồm ID bộ/bài, phiên bản/hash và đường dẫn gói; exercises tách theo lesson/review, everyday chia theo nhóm, affixes là nguồn tra riêng. Chỉ tải gói khi mở dạng bài liên quan. Catalog lõi không import tất cả gói. ID câu nguồn cần ổn định khi sửa lỗi chính tả; phiên bản nội dung thay đổi độc lập với ID.

**Part 5 đã phân loại lại:** builder nhận 300 câu hợp lệ (từ 26/12/2026, sau các sửa ở mục 12) trong 50 gói. Ít nhất ba trong bốn options cùng family/gốc của từ liên kết (kể cả biến tố và biến đổi hình thái có luật) thì là dạng từ; dưới ngưỡng đó thì giữ cloze. UI có hai nút “Luyện dạng từ” và “Luyện điền chỗ trống”, chỉ mở các câu đúng nhãn, event giữ đúng questionKind.

**Mức gõ dạng từ:** nút “Luyện dạng từ — gõ” dùng lại các câu `word-form-choice` đã tải, chuyển thành `word-form` khi bắt đầu lượt. Đề là câu khuyết kèm `(từ gợi ý)` ở cuối; từ gợi ý lấy từ option ngắn nhất khác đáp án đúng và thuộc family đã ghi trong catalog (`word.text` + `word.family`), so sánh không phân biệt hoa/thường và khoảng trắng ngoài. Nếu bằng độ dài thì giữ thứ tự options nguồn. Không dùng suy diễn hình thái để coi một distractor khác gốc là từ gợi ý. Nếu không có option phù hợp thì dùng `word.text` khi khác đáp án; nếu vẫn không có thì bỏ câu. Vì vậy số câu mức gõ hiển thị là giới hạn trên theo gói nguồn. Đáp án nguồn giữ nguyên, kể cả biến tố và cụm nhiều từ; options của câu gõ được ghi `[]` và validator cũng nhận trường bị lược bỏ. Câu hoàn chỉnh trong feedback bỏ đuôi `(từ gợi ý)`; prompt lưu trong session giữ nguyên cho reload/retry.

Câu mới luôn giữ `sourceId` và `sourceVersion` của Part 5. Hai field này optional trong type `word-form`; validator chấp nhận cùng thiếu hoặc cùng có giá trị hợp lệ. Event mới ghi `questionKind: word-form`, `sourceQuestionId`/`sourceVersion` khi có metadata nguồn, contentVersion của catalog và scoringVersion 6. Gợi ý từ gốc trong prompt đã lưu giữ nguyên khi reload hoặc retry. Validator tiếp tục đọc câu/event cũ; giữ schemaVersion 2, ID event sessionId:index, fingerprint catalog và tên IndexedDB.

Mức gõ chạy practice, dùng `LetterSlotsInput` và cùng luật gợi ý `floor(số chữ cái × 0.3)` của recall/cloze: trong hạn mức vẫn được chấm đúng, vượt hạn thì assisted. Không tăng box, đổi dueAt/reviewedDay hoặc tạo tiến độ từ mới. Gợi ý đã lộ được lưu trong session, đồng bộ tab và reset khi sang câu mới.

Đáp án được đối chiếu với từ chính/family trong đúng bài, có quy tắc số nhiều, chia động từ, trường hợp bất quy tắc và gốc cụm động từ. Nếu khớp từ hai wordId trở lên vẫn bỏ qua, kể cả một trong hai là khớp chính xác. Không chọn wordId chỉ bằng tiền tố giống nhau. Phân loại family có thêm quy tắc tạo từ và danh sách biến đổi chính tả không đều trong `scripts/lib/word-forms.mjs`; các mở rộng phân loại không được dùng tùy tiện để đoán liên kết đáp án.

**Cloze từ catalog:** builder chỉ ghi câu nguồn với `options: []`, lấy ví dụ đầu tiên chứa đúng một lần từ chính, thay bằng chỗ trống. ID `catalog:example:<wordId>:<index>` giữ nguyên. Khi bắt đầu lượt, chọn ba nhiễu từ pool theo tiến độ hiện tại, loại family/synonym hai chiều, chuẩn hóa chống trùng, rồi xáo bằng seed session. Thiếu ba nhiễu an toàn thì bỏ câu; tránh lặp bộ bốn khi đủ pool. Loader nhận cả gói nguồn mới và gói cũ có bốn options. Session vẫn bắt buộc bốn options và giữ nguyên lựa chọn đã lưu; validator snapshot không nới lỏng. Part 5 giữ options biên soạn sẵn. Thay gói bài tập không đổi catalog/fingerprint, schemaVersion hoặc cách chấm.

Đã lấy lại 76 câu trước đây bị `unlinked-answer` trong dữ liệu commit 82c1cff (khác số 75 nêu khi review). Một câu còn bị bỏ vì lựa chọn không hợp lệ. Báo cáo `src/content/exercise-report.json` có sourceQuestions/count/byKind, recovered, skipped và linked để truy từng câu. Giữ nguyên câu/options/đáp án V1; không tự sinh distractor cho Part 5. Các số phân loại mới tính trên toàn bộ 299 câu sau khi khôi phục và bổ sung biến thể, không dùng số 205/223 làm quota.

Gói được tải theo bài, có sourceVersion độc lập; contentVersion của event mới luôn là catalog. Lỗi tải được thử lại; reload/resume dùng câu đã lưu, không cần tải lại gói. Session/event cũ vẫn đọc được và không tự đổi nhãn lịch sử. Builder dọn toàn bộ file trong thư mục output trước khi ghi gói mới; chỉ giữ các gói hiện hành mà manifest trỏ tới. Tab/cache còn manifest cũ cần tải lại trang nếu chưa tải gói trước đó.

Hai dạng biên soạn vẫn chạy practice: ghi kết quả, không tăng box/dueAt hoặc tạo tiến độ từ mới. Loader/manifest cho everyday/affixes/ETS chưa triển khai; ETS vẫn rỗng.

**Xáo đáp án nhận biết:** Fisher–Yates dùng seed từ đúng session ID, wordId và hướng câu hỏi. Options được lưu trong session nên reload không đổi thứ tự; lượt/retry mới có seed mới. Không còn xoay theo độ dài từ. Vì chỉ có bốn vị trí, hai seed khác nhau vẫn có thể tình cờ đặt đáp án đúng cùng vị trí; không dựa vào đó để nhận diện session hoặc suy đoán điểm.

### Đồng nghĩa: hai mức practice

`synonym-choice` hỏi từ gốc, chọn một synonym theo seed session. Nếu từ có antonym hợp lệ, khoảng một phần ba lượt hỏi trái nghĩa. Prompt mới chỉ là `word.text` ở cả hai hướng; tiêu đề và nhãn `ĐỒNG NGHĨA`/`TRÁI NGHĨA` trên UI đọc từ direction. Validator vẫn nhận session cũ có tiền tố `TRÁI NGHĨA:` khi direction là antonym, UI bỏ tiền tố khi hiển thị từ. Synonym/antonym trùng từ gốc hoặc mâu thuẫn giữa hai danh sách không được dùng làm đáp án. Tách các mục ngăn bằng dấu phẩy/chấm phẩy, normalize hoa/thường/khoảng trắng và giữ cách viết đầu tiên khi trùng.

`synonym-context` chọn ví dụ đầu tiên chứa từ/cụm gốc đúng một lần, khớp nguyên từ và không phân biệt hoa/thường. Bỏ ví dụ chứa chỗ trống có sẵn hoặc không khớp; không có ví dụ hợp lệ thì bỏ từ. Prompt giữ nguyên câu, target ghi từ cần gạch chân; không khoét trống và không thay synonym vào câu, kể cả trong feedback. Hướng của mức này luôn là synonym.

Ba nhiễu dùng pool chung: từ cùng bài và từ cùng từ loại đã `progress.tested` ở bài khác; khi thiếu mới lấy từ cùng bài khác từ loại, rồi family của từ trong bài. Không lấy từ chưa học ở bài khác, kể cả cùng chủ đề, và không lấy aliases synonym làm nhiễu. Giữ toàn bộ bộ lọc unsafe hiện có: synonyms/antonyms/family, quan hệ ngược, giao synonym, chuẩn hóa chống trùng. Thiếu ba nhiễu thì bỏ câu. Áp dụng cùng ranh giới pool cho recognition/meaning, synonym và nghe chọn; callback `startExercises(sessionId, snapshot)` dùng progress mới nhất trong transaction. Đáp án/options xáo theo seed và lưu trong session.

Các field direction/target/sourceId/sourceVersion trong hai nhánh mới là optional để đọc dữ liệu cũ; generator luôn ghi direction, source metadata và target cho ngữ cảnh. Khi thiếu direction thì đọc là synonym, không diễn giải prompt trái nghĩa thiếu direction thành dữ liệu hợp lệ. ID nguồn là `synonym-choice:<wordId>:<direction>` hoặc `synonym-context:<wordId>:<exampleIndex>`, sourceVersion bằng catalog. Event mới lưu direction optional, questionKind riêng và scorer chuỗi hiện có với scoringVersion 6 và hintCount/hintLimit 0. Không suy diễn direction cho event lịch sử. Hai mức chỉ chạy practice, giữ schemaVersion 2, ID event, lịch ôn và catalog/fingerprint.

### Nghe trên Edge/Chrome desktop

`listen-choice` và `listen-type` chỉ chạy practice, giữ schemaVersion 2. Prompt lần lượt là “Nghe và chọn từ.” và “Nghe và gõ từ.”, không chứa từ đích. Answer lấy word.text; sourceId `<kind>:<wordId>`, sourceVersion bằng catalog; hai field nguồn optional để đọc bản sao không có metadata. Event 1–5 vẫn đọc được. Hai dạng nghe dùng scorer chuỗi hiện có với scoringVersion 6, ID event vẫn sessionId:index. Practice không tăng box hoặc đổi dueAt/reviewedDay.

Nghe chọn có đúng bốn từ khác nhau sau normalize, dùng pool cùng bài/từ đã tested nêu trên. Trong từng tier từ gốc, ưu tiên cùng chữ đầu hoặc độ dài chênh không quá hai chữ cái; family chỉ bù sau từ gốc cùng bài khác từ loại. Nghe gõ dùng LetterSlotsInput, hintLimit = floor(số chữ cái × 0.3), vượt hạn mới assisted. Nghe lại/nghe chậm không tính hỗ trợ.

Câu tự đọc khi mở và khi sang câu mới; có nút Nghe lại không chứa đáp án trong nhãn. Hủy phát âm khi rời câu. Nếu chưa có giọng tiếng Anh, ẩn nút vào bài nghe; lượt đã lưu vẫn mở được nhưng khóa nhập/chọn cho tới khi có giọng, cho phép kết thúc lượt hoặc mở Cài đặt. Giọng/tốc độ chỉ lưu trong localStorage `vocab-speech-settings`, không nằm trong snapshot. Chỉ kiểm chứng Edge/Chrome desktop; không thêm xử lý iOS/Safari.

### Match theo chủ đề

Mỗi bảng có 6 question `match` liên tiếp, chỉ trong session practice; `prompt` là từ tiếng Anh, `answer` là nghĩa Việt, mỗi cặp có wordId riêng. Generator ghi chung groupId `<sessionId>:match:<topicId>`, sourceId `match:<topicId>:<wordId>` và sourceVersion catalog. Metadata optional; khi không có groupId, sáu question liên tiếp vẫn tạo một bảng. Validator giữ schemaVersion 2 và đọc các loại câu/session/event cũ như trước.

Chọn từ trong các bài cùng chủ đề, xáo nhóm `progress.tested` trước rồi bù từ chưa học. Loại từ tiếng Anh trùng sau normalize và các nghĩa có gloss trùng/chứa nhau theo cả hai chiều; tách gloss bằng dấu phẩy/chấm phẩy như recognition. Không đủ 6 cặp thì không sinh bảng dở. Hai cột có thứ tự ổn định theo session; mỗi lần mở bảng mới dùng session seed mới.

Session.index giữ ở question đầu của bảng cho tới khi cả 6 cặp được nối đúng. Nối sai đánh dấu index từ bên trái trong `session.matchMistakes?: number[]`, lưu ngay và giữ qua reload/đồng bộ tab; không chấm sai từ không được chọn bên trái. Nối đúng khóa cả hai ô và ghi đúng một event `sessionId:index` cho cặp đó, theo index question gốc, kể cả nối không theo thứ tự. Event `correct` chỉ true nếu cặp chưa có lần nối sai; `assisted` false, hintCount/hintLimit 0, hintKinds rỗng và scoringVersion 6. Không dùng scorer chuỗi thông thường để chấm Match và không thay đổi progress, box, dueAt hoặc reviewedDay.

Sau 6 event mới sang feedback của bảng; advance nhảy 6 question hoặc kết thúc lượt. Kết thúc sớm giữ các event đã hoàn tất, không tạo event giả cho cặp chưa nối xong. Từ màn kết quả, “Nối bảng mới” mở lại đủ 6 cặp của chủ đề với seed mới, không dùng bộ retry chỉ gồm vài cặp sai. Catalog/fingerprint và ID event giữ nguyên.

Avatar dùng 20 ảnh SVG tĩnh kiểu cartoon lưu trong `public/avatars/cartoon` (id lưu vẫn là `notionists-01` đến `notionists-20`), không có thư viện/API sinh ảnh lúc chạy. `settings.avatarSeed` vẫn optional, chuỗi không rỗng tối đa 200 ký tự, schemaVersion 2. Seed cũ và tên được ánh xạ ổn định sang một ảnh; không tự viết lại dữ liệu cũ. Chọn ảnh mới lưu seed preset; backup giữ nguyên lựa chọn. Không đổi tiến độ hoặc catalog/fingerprint.

## 5. Hợp đồng đăng nhập và đồng bộ (28/10/2026)

Người dùng chốt Firebase project mới `vocab-web-next`, Google Auth và đồng bộ. Không kết nối project V1. Snapshot vẫn schemaVersion 2, database `vocab-learn-v2`, event ID `sessionId:index`, scoringVersion và fingerprint không đổi.

Thiết kế và kế hoạch triển khai:

- [x] Nhật ký bất biến dưới `users/{uid}/changes/{operationId}`; transaction cấp `order` tăng dần và thời gian server, retry theo operationId không tạo thêm thay đổi. Payload lớn chia chunk trong cùng transaction. Không ghi đè snapshot của máy khác.
- [x] IndexedDB giữ nguyên key `guest`; tài khoản dùng `user:<uid>`, với snapshot, nhật ký đã nhận và outbox trong cùng transaction. Session đang làm giữ riêng mỗi máy. Đổi user chặn thao tác cho tới khi đọc đúng namespace; callback cũ không được cập nhật user mới.
- [x] Tiến độ trước sync/import là seed theo từng từ, giữ cả import V1 không có event. Seed đến đầu tiên thắng khi trùng từ; event đã nằm trong seed không tính lại. Event mới được tính lại theo policy 1 và thứ tự server, dùng thời gian server khi xác định lịch ôn; practice/Match không đổi lịch. Không lấy box lớn nhất.
- [x] Cài đặt cập nhật theo field; từ riêng/yêu thích theo ID; lịch sử theo sessionId; import và archive giữ lại. Hỏi rõ nhập guest vào tài khoản, không tự nhập khi đổi user. Guest gốc được giữ nguyên; lựa chọn nhớ riêng từng tài khoản trên máy.
- [x] Khôi phục backup là thao tác thay thế có generation mới. Thay đổi offline dựa trên generation cũ bị chặn, giữ outbox và cho xuất backup trước khi chọn dùng dữ liệu mới, không tự phục hồi dữ liệu đã bị thay.
- [x] Google popup, quan sát auth state, lỗi tiếng Việt; config công khai chỉ cho project mới; SSR không gọi API trình duyệt. Rules chỉ cho chủ UID đọc/ghi, kiểm tra cấu trúc, nhật ký/chunk bất biến, counter liên kết transaction.
- [x] Kiểm chứng RED/GREEN cho replay, retry, seed cũ, hai thiết bị, practice, namespace và callback trễ; Emulator cho Auth/Firestore/rules; E2E Settings/đổi user/offline và accessibility; lint/format/build cuối đợt.

Giới hạn: chưa có backend chống người dùng tự sửa điểm của chính họ; thứ tự commit server là thẩm quyền khi gộp lịch, không suy ra giờ thực tế của thao tác offline. Chỉ tải nhật ký thuộc UID hiện tại; tối ưu checkpoint/phân trang có thể bổ sung khi nhật ký lớn. Không thay đổi giọng/tốc độ phát âm theo tài khoản.

### Cấu hình và vận hành

- Firebase project `vocab-web-next`, database `(default)`, Standard, `asia-southeast1`. Web config là cấu hình công khai trong `src/lib/firebase.ts`; không cần service-account/private key trên Vercel. `NEXT_PUBLIC_FIREBASE_API_KEY` chỉ là override tùy chọn; để trống dùng config đã được cung cấp. Analytics không khởi tạo.
- Bật Google provider và cho phép domain `vocab-web-beta.vercel.app`, `localhost`, `127.0.0.1` trong Authentication. Không đổi `authDomain` sang domain Vercel khi chưa proxy Firebase auth handler.
- Publish rules: `npx -y firebase-tools@latest deploy --only firestore:rules --project vocab-web-next`. Không deploy Hosting/rules vào project V1.
- Kiểm thử local: `npx -y firebase-tools@latest emulators:start --only auth,firestore --project demo-vocab-sync`; đặt `NEXT_PUBLIC_FIREBASE_EMULATORS=1` khi chạy Next dev. Chạy `FIREBASE_SYNC_EMULATOR_TEST=1 npx vitest run src/data/sync-emulator.test.ts` và `E2E_FIREBASE_EMULATOR=1 PW_CHANNEL=msedge npx playwright test e2e/auth-sync.spec.ts`. Biến môi trường ví dụ theo cú pháp shell POSIX; trong PowerShell dùng `$env:TEN_BIEN = '1'`.
- Không đặt `NEXT_PUBLIC_FIREBASE_EMULATORS` trên Vercel. Emulator dùng riêng project demo; production luôn dùng project mới. Mỗi operation giới hạn 6 MB, chia chunk không cắt đôi emoji; vượt giới hạn báo rõ và giữ dữ liệu local, không cắt archive âm thầm.
- Rules là bản đầu đã kiểm thử Emulator: owner-only cho từng UID, kiểm tra key/type/counter và nhật ký bất biến. Cần review lại khi mở rộng schema hoặc phát hành rộng; không bảo đảm chống chủ tài khoản tự sửa điểm của chính họ.

Kiểm chứng cuối: 190/190 unit và Emulator tests; 4/4 E2E Auth/sync desktop/mobile; các spec trạng thái lưu và theme qua sau khi chặn nút theme lúc chưa ready. Typecheck, format và build production qua; lint 0 lỗi, 1 cảnh báo ref dùng để vô hiệu hóa callback cũ. Review đã sửa session sau restore, kết nối lại listener và form nhận settings từ cloud.

## Kiểm chứng

Các test mới đã chạy RED trước sửa: thiếu metadata, nhận metadata sai, không nhận câu nhập chữ thiếu options. Test tương thích wire format cũng phát hiện việc bỏ options rỗng; generator đã giữ lại trường đó cho schema 2.

Đợt này đã kiểm tra cloze-choice, recognition hai hướng và gợi ý chữ khóa; đợt sửa scoringVersion 2 đã qua 58 unit tests và 40 E2E desktop/mobile; lint/typecheck/format/build đều qua. Catalog vẫn 600 từ/50 bài, fingerprint `54681aa41d1b`. Chưa có kiểm chứng độc lập từ reviewer khác trong đợt này; kiểm tra iPhone thật không nằm trong phạm vi theo yêu cầu người dùng.

## 6. Đã làm: nhiều quyển sách

Ngày 26/10/2026. Nội dung tách theo quyển để thêm sách mà không đụng tiến độ đã lưu.

- **Nguồn và output:** mỗi quyển khai báo ở `content/books/<bookId>/book.json`; `scripts/build-content.mjs` gọi builder của quyển, kiểm tra chung rồi ghi `src/content/books/<bookId>/` (book, catalog, report, exercise-manifest, exercise-report), `public/exercises/<bookId>/cloze/` và `src/content/books/registry.ts`. Builder xóa cả hai thư mục output trước khi ghi.
- **ID từ:** progress/event vẫn khóa theo wordId toàn cục. Quyển mới bắt buộc tiền tố `<bookId>:`; trùng ID giữa các quyển làm build lỗi. `toeic-600` có `legacyWordIds: true`, giữ nguyên 600 ID cũ nên không cần migration.
- **Fingerprint:** chỉ băm `{lessons, topics, words}` của từng quyển, không gồm metadata sách. Catalog TOEIC sau khi tách vẫn là `cbd94fa970e5`; gói bài tập giữ nguyên version, chỉ đổi URL sang `/exercises/toeic-600/cloze/`. Tab còn manifest cũ cần tải lại trang nếu chưa tải gói.
- **Quyển đang học:** `settings.bookId?` là field optional, schemaVersion vẫn 2. Validator chỉ kiểm tra dạng slug, không bắt buộc quyển còn tồn tại; ID không còn trong thư viện thì dùng quyển mặc định (quyển legacy, luôn đứng đầu registry). Hôm nay/Bộ học/Tiến độ theo quyển đang học; Thư viện và màn học tra từ của mọi quyển.
- **Session:** catalog của lượt (distractor, contentVersion) lấy từ quyển chứa từ đầu tiên có chủ; lượt chỉ có từ tự thêm dùng quyển đang học. Màn học coi lượt là cũ khi `contentVersion` không khớp version catalog của quyển nào.
- **Generator:** synonym/build tra chủ đề và sourceVersion theo quyển của từng từ; cloze tải và kiểm tra gói theo quyển (`loadClozeLesson(book, lessonId)`, `validateClozePack(pack, entry, catalog)`).
- **URL:** `/books/<bookId>/lessons/<n>`, sinh tĩnh cho mọi bài; `/lessons/<n>` chuyển hướng 308 về `toeic-600`.

Builder chung `word-list` (`scripts/books/word-list.mjs`) đọc thẳng `words.json` của quyển mới. Chưa làm: lọc theo quyển trong Thư viện, tách tiến độ hiển thị theo quyển trong lịch sử phiên.

## Tu luyện và bảng xếp hạng (2026-10-31)

- Không thêm điểm EXP hoặc cấp độ vào snapshot. `schemaVersion: 2`, fingerprint catalog và cách chấm/lịch ôn giữ nguyên. Đếm mỗi ID có `progress.tested` một lần và chỉ nhận ID thuộc sách qua `bookOfWord`; từ riêng/ID đã bỏ không tăng số từ xếp hạng. Làm lại một từ không cộng thêm.
- 12 cảnh giới theo số từ: Phàm Nhân 0, Luyện Khí 10, Trúc Cơ 25, Kim Đan 50, Nguyên Anh 80, Hóa Thần 120, Luyện Hư 180, Hợp Thể 250, Đại Thừa 330, Độ Kiếp 420, Chân Tiên 520, Tiên Đế 600. Đây là thước đo tích lũy từ đã học và kiểm tra, không chứng minh đã nhớ vững.
- Avatar là 20 ảnh SVG tĩnh kiểu cartoon. Khung CSS và huy hiệu Lucide đổi theo cảnh giới; gương mặt/seed đã chọn không đổi khi tiến hóa. Không sinh hình hoặc gọi API ảnh khi sử dụng.
- Collection `leaderboard/{uid}` chỉ dành cho tài khoản có username và không bật ẩn. Trường bắt buộc: `version: 1`, `username` (3–20 ký tự a–z, 0–9, \_), `avatar` (index 0–19), `learnedCount` (số nguyên 0–100000), `updatedAt` (server timestamp). UID là ID document, không sao chép email, snapshot hay nhật ký học sang collection này.
- Người đã đăng nhập được đọc hồ sơ công khai và query tối đa 50 mục, sắp `learnedCount` giảm dần. Cùng số từ được cùng hạng. Không suy đoán thứ hạng ngoài top 50. Chỉ chủ UID được ghi/xóa hồ sơ; validator được áp dụng cho cả create/update. Collection `users/{uid}` tiếp tục riêng tư.
- Khi trạng thái tài khoản đã đồng bộ, số từ và index avatar cập nhật cho hồ sơ đã tham gia. Transaction đọc lại hồ sơ tài khoản và chỉ ghi khi username hoàn tất, không bật ẩn. Số từ/avatar được lấy từ lịch sử confirmed, không lấy bản pending; không dùng tiến độ khách hoặc tài khoản khác để ghi điểm.
- Ẩn khỏi bảng xóa duy nhất hồ sơ công khai, giữ nguyên username và tiến độ học. BXH dùng username đã giữ chỗ, không dùng tên/email Google. Chính sách hiển thị nằm trong hồ sơ cloud, không thêm field snapshot.
- Điểm là bản tóm tắt do client tính từ tiến độ đồng bộ; rules kiểm tra quyền, kiểu và giới hạn nhưng không xác minh việc học hoặc chống sửa điểm ở client. Bảng dùng để khích lệ học, không phải bảng thi có thưởng/được máy chủ chấm độc lập.

## Phân tích từ hai mức và gốc từ mở rộng

- Mức cơ bản luôn có khi `family[].parts` gồm ít nhất hai mảnh: hiển thị mảnh và nghĩa phụ tố từ `data/generated/affixes.json`. Mảnh thân từ chưa có phân tích gốc được ghi là thân từ, không suy đoán ngữ nguyên.
- `settings.deepRoots?: boolean` mặc định tắt khi bị lược bỏ. Validator nhận snapshot schema 2 cũ không có field này, chỉ nhận boolean khi có; luồng đồng bộ chấp nhận field optional. Bật/tắt không đổi tiến độ, catalog hoặc scoringVersion.
- Khi tắt, không quảng bá mục gốc từ trên thẻ hoặc menu và không tải component phân tích sâu vào thẻ. Đường dẫn `/roots` và `/roots/[id]` vẫn đọc trực tiếp được. Khi bật, mục “Bản chất từ” tìm khớp nguyên từ trong từ chính/family, dùng phân tích được cung cấp và liên kết tới gốc. Các trang gốc không đưa vào sitemap.
- Nguồn độc lập `content/roots/roots.json`: 61 gốc, 434 từ, cùng 5 họ tiền tố tuỳ chọn (`prefixFamilies`, hiện ở trang phụ tố), 7 giới từ tuỳ chọn (`particles`, trang `/particles`; field tuỳ chọn `pair` trỏ tới mục đối chiếu cùng danh sách, ví dụ in ↔ on, hiện thành link “So sánh”) và 10 từ đa nghĩa tuỳ chọn (`coreWords`, cùng dạng với `particles`, trang `/core-words`); nghĩa phụ tố của phân tích sâu dùng bảng `affixes` đi kèm nguồn (có thể khác nghĩa khái quát trong bảng phụ tố mức cơ bản). Đây là nội dung mở rộng, không trộn vào words/lessons/topics hoặc fingerprint.
- Build và validate-content kiểm tra ID gốc duy nhất, mỗi phụ tố trong parts có trong bảng affixes, mọi `book.wordId` của từ chính/family đều tồn tại. Nhãn bài/link tra lại sách và bài thực qua `bookOfWord`, không dựa vào số bài ghi chú nếu bị lệch. `bank` trong `bankrupt` là thành tố từ ghép (`role: word`), không phải phụ tố.
- Trang gốc hiển thị hình ảnh cốt lõi dưới dạng mô tả ghi nhớ trong dữ liệu, origin, chip phân tích, logic và family. Từ có liên kết sách gắn “Trong sách · Bài N”; còn lại là “Mở rộng”. Không tạo bài tập, từ mới, event hoặc progress cho các từ mở rộng.

## Username và hoàn tất tài khoản

- Google Auth mới chỉ xác thực danh tính. Tài khoản ứng dụng hoàn tất khi có hồ sơ `profiles/{uid}` và reservation `usernames/{name}` hợp lệ. Chưa hoàn tất thì chỉ hiện bước “Chọn username”/đăng xuất; chưa mở profile học, chưa khởi động sync hoặc ghi BXH. Đăng nhập lại vẫn hỏi tiếp nếu chưa chọn xong. Khách không cần username và không có record BXH.
- Username khớp `^[a-z0-9_]{3,20}$`, duy nhất. `usernames/{name}` chỉ có `{uid}`, tạo khi chưa tồn tại, bất biến và gắn với hồ sơ cùng transaction. Đổi tên giải phóng reservation cũ trong chính transaction đó; không cho xóa reservation khi hồ sơ còn giữ tên.
- Hồ sơ riêng `profiles/{uid}` gồm `version: 1`, `username`, `hiddenLeaderboard: boolean`, `updatedAt` server timestamp. Chỉ chủ UID đọc/ghi. Tên cũ, tên mới, hồ sơ và username trên BXH được cập nhật nguyên tử. Không thêm username vào snapshot schema 2.
- `hiddenLeaderboard` mặc định false sau hoàn tất username. Bật “Ẩn khỏi bảng xếp hạng” cập nhật hồ sơ và xóa `leaderboard/{uid}` trong cùng transaction; username vẫn được giữ. Tắt ẩn cho phép bộ cập nhật tạo lại BXH sau khi tiến độ đã đồng bộ.
- Rules kiểm tra tài khoản hoàn tất trước mọi read/write nhật ký học và trước truy vấn BXH. Hồ sơ/reservation được đọc để chọn username trước bước này; người chưa hoàn tất chỉ có thể đọc record BXH của chính mình phục vụ transaction, không được ghi hoặc query bảng chung.
- Cache hồ sơ đã xác nhận được lưu riêng theo project + UID để tài khoản đã hoàn tất tiếp tục học offline; cache không chứa email và không đi vào snapshot/backup. Giá trị pending không được coi là username đã xác nhận. Rules luôn kiểm tra hồ sơ/reservation thật phía server.
- Người dùng cũ chưa có hồ sơ username phải hoàn tất bước này khi đăng nhập bằng phiên bản mới; nhật ký và tiến độ cloud cũ được giữ nguyên. Client username và bộ rules tương ứng được phát hành cùng đợt. Người dùng đã duyệt triển khai ngày 2026-10-31; rules đã được deploy vào project `vocab-web-next`.

## Quyền kiểm tra nội dung

- Firebase ID token có claim `contentReviewer: true` mới mở trang `/admin` (khu “Kiểm soát nội dung” và “Kiểm tra tính năng”) và mục “Admin” trong menu avatar; `/review` cũ chuyển hướng sang `/admin#content`. Email ở client không phải cơ chế cấp quyền. Claim không nằm trong snapshot, backup hay hồ sơ học.
- Phần xem trước chỉ đọc catalog/gói bài tập và dùng lại bộ sinh câu hỏi với seed xem trước. Không tạo session/event thật, không đổi tiến độ và không đọc dữ liệu học của tài khoản khác.
- Chế độ thử (`/admin#test`): cả web chạy trên một snapshot giả giữ trong tab (`sessionStorage` `vocab:test-mode:v1`), profile `test:<id>`. Store thật, IndexedDB, đồng bộ và BXH không nhận gì từ các màn đang thử; thao tác đổi tài khoản thật (username, ẩn BXH, nhập dữ liệu khách, khôi phục) bị chặn, riêng sửa nội dung trong Admin vẫn là sửa thật. “Qua ngày mới” lùi mọi mốc thời gian trong snapshot một ngày (`passDays`), không đổi đồng hồ. Thoát hoặc đóng tab là mất dữ liệu thử.
- Kiểm tra BXH chỉ đọc `leaderboard/*` (tối đa 500 với claim reviewer, 50 nếu rules chưa có quy tắc đó) và gắn cảnh báo; không sửa hay ẩn ai.
- Script cấp quyền giới hạn ở tài khoản Google đã xác minh khớp chính xác email được chỉ định bằng `--email`, project `vocab-web-next`, xác nhận UID trước khi cập nhật riêng claim reviewer. Không thay rules hoặc quyền đọc/ghi `users/{uid}`; mọi dữ liệu học vẫn chỉ chủ UID truy cập.

## Chỉnh sửa nội dung từ Admin (2026-11-03)

- Bản sửa lưu ở Firestore `contentEdits/{kind~bookId~target}`: `version: 1`, `kind` (`word` | `lesson` | `topic` | `exercise`), `bookId`, `target`, `data` (JSON dạng chuỗi), `hidden`, `lessonId` (chỉ exercise), `updatedAt` server timestamp, `updatedBy` UID. Ai cũng đọc được (đọc qua REST, không cần SDK); chỉ token có `contentReviewer: true` được ghi/xoá.
- Bản sửa luôn được ghép lên catalog gốc trong bundle; xoá bản sửa là trở về nội dung gốc. Bản sai định dạng, sai quyển hoặc trỏ tới bài/chủ đề không tồn tại bị bỏ qua, không làm hỏng web.
- Từ: sửa giữ nguyên ID; từ mới có ID `<bookId>:<slug>-<ngẫu nhiên>` (kể cả `toeic-600`; ID cũ không đổi), nằm cuối bài của nó. “Xoá” là ẩn: từ biến khỏi bài, ôn tập, thư viện, đếm tu luyện; progress/event của ID đó vẫn giữ trong snapshot và sync, bỏ ẩn là hiện lại nguyên tiến độ.
- Có bản sửa word/lesson/topic thì `catalog.version = <fingerprint gốc>+e<hash bản sửa>`; không sửa thì giữ nguyên fingerprint. Lượt học tạo trước bản sửa nhận nhánh “Nội dung bài học đã cập nhật” sẵn có. Fingerprint gốc của bundle và quy tắc build không đổi.
- Câu bài tập biên soạn: gói gốc vẫn được kiểm tra với catalog/version gốc rồi mới ghép bản sửa (sửa theo `sourceId`, ẩn, thêm `sourceId` mới dạng `admin:...`). Bài có bản sửa đổi `version` của gói thành `<version gốc>+e<hash>`, câu ghi `sourceVersion` mới; câu của từ đã ẩn bị bỏ. Không đổi catalog.version.
- Client lưu bản sửa vào localStorage `vocab:content-edits:v1`, áp dụng trước khi mở store; mỗi trình duyệt hỏi Firestore tối đa 15 phút/lần (admin lưu xong thì làm mới ngay). Bản mới chỉ áp dụng ngay khi không có lượt học dở; nếu đang học thì áp dụng ở lần mở sau. Trang tĩnh dựng sẵn (gốc từ, phụ tố, kiến thức) vẫn theo nội dung gốc.

## 7. Pilot kho từ vựng theo nghĩa (2026-11-05)

Triển khai theo yêu cầu người dùng trên main từ f56b37a, cùng đợt làm lại thẻ học. Kết quả kiểm chứng cuối được ghi bên dưới. Hợp đồng này thay đề xuất mỗi từ chỉ học một nghĩa: sách chọn nhóm nghĩa phổ biến cần học; mỗi nghĩa là một LearningItem, còn kết quả qua/chưa thuộc được tổng hợp theo nhóm từ.

### Nguồn nội dung và định danh

- Nguồn dùng chung: content/lexicon/pilot.json, version 1. Lexeme có ID độc lập sách, text, core tùy chọn và senses; không đặt pos trên Lexeme. Sense có ID theo nghĩa, pos, nghĩa/giải thích Việt, định nghĩa Anh, ví dụ Anh–Việt, patterns, synonyms/antonyms, nguồn và status draft/reviewed.
- Binding sách: content/books/toeic-600/senses.json, version 1, ánh xạ wordId cũ tới lexemeId và danh sách required có thứ tự. Không suy đoán mức phổ biến từ thứ tự từ điển. Nghĩa reviewed ngoài required chỉ để tra cứu, không được đưa vào LearningItem, lịch ôn hoặc pool nhiễu.
- Pilot có 18 Lexeme / 45 nghĩa reviewed: đủ 12 từ bài 19 và charge, address, balance, file, return, establish, apply, order (charge/order đã nằm trong bài 19). Có 38 nghĩa cần học và 7 nghĩa đọc thêm. Giữ nguyên bài gốc của các từ ngoài bài 19.
- Nội dung do agent biên soạn với nguồn sách ghi rõ từng nghĩa và đường dẫn dictionary; một agent độc lập rà soát 45 nghĩa, phát hiện 6 chỗ cần chỉnh. Đã tách file/tệp máy tính, balance/thăng bằng thể chất, sửa balance/cân đối sổ sách, ví dụ order/đơn đặt hàng, định nghĩa estimate và nguồn term. Ghi provenance rà soát độc lập; đây không phải tuyên bố người dùng đã duyệt từng câu.
- Chỉ reviewed được công bố; draft giữ ở nguồn biên soạn. Binding tới draft/thiếu nghĩa/trùng ID/thiếu nguồn làm compiler báo lỗi. core là field tùy chọn dạng meaning/image/note; chưa gộp coreWords trong roots.json hay đổi trang core-words.
- Mục học nghĩa chính giữ nguyên wordId cũ; nghĩa bổ sung có ID <bookId>:<legacyWordId>:<senseId>. Word phẳng là projection tương thích của từng nghĩa; pos/meaning/definition/examples/synonyms/antonyms lấy đúng sense. Catalog vẫn 600 nhóm từ; bookOfWord/wordsById nhận cả ID mục học bổ sung.

### Luồng kiểm tra đã chốt

1. Hỏi mỗi nghĩa cần học đúng một lần. Câu chọn nghĩa có ví dụ ngữ cảnh để phân biệt nghĩa; không chỉ hỏi từ rời rồi bắt đoán nghĩa nào.
2. Nếu tất cả đều đúng, từ qua lượt kiểm tra. Nếu A sai, tiếp tục kiểm tra mỗi nghĩa còn lại một lần.
3. Nếu một nghĩa khác cũng sai, từ chưa thuộc; hoàn tất các câu lần đầu còn lại để có đủ kết quả, không tạo câu hỏi lại.
4. Nếu chỉ A sai và mọi nghĩa khác đúng, học lại A rồi hỏi lại A đúng một lần. Đúng thì qua, sai thì chưa thuộc. Với N nghĩa có tối đa N + 1 câu; giới hạn ba câu chỉ là trường hợp hai nghĩa. Từ một nghĩa cũng có tối đa một lần học lại/hỏi lại.

Câu hỏi lại được nối ở cuối danh sách session, không chèn trước câu đã lưu và không đổi index/event ID. Mỗi câu sai vẫn giữ event sai dù câu sửa lỗi sau đó đúng. Reload giữ nguyên câu/đáp án/options/trạng thái; stale index hoặc event trùng không được ghi thêm. Kết thúc khi đang chờ câu sửa lỗi vẫn là chưa kiểm tra đủ, không tính qua.

### Tiến độ, migration và đồng bộ

- Giữ IndexedDB vocab-learn-v2, snapshot schemaVersion 2, ID từ, ID event sessionId:index và toeic-600 mặc định. senseMigration tạo manifest alias version 1; migrateLearningSnapshot xác minh alias và trả nguyên snapshot. Đây là identity migration, không ghi lại tiến độ hay gắn senseId giả vào lịch sử.
- Mọi field progress/event cũ, gồm box/dueAt/reviewedDay/contentVersion/sourceVersion/scoringVersion, giữ nguyên. Primary ID tiếp tục là mốc tương thích; lịch sử cũ từng trộn nhiều nghĩa không được coi là bằng chứng đã thuộc các nghĩa bổ sung. Các nghĩa mới bắt đầu chưa học, không sao chép box sang chúng.
- WordProgress có groupWordId optional cho mục học bổ sung. Đếm mục tiêu ngày/tu luyện/BXH theo nhóm từ một lần; không cộng thêm từ vì có nhiều sense.
- Question và event nhóm có senseCheck optional: wordId nhóm, lexemeId, senseId, itemIds của lượt, requiredItemIds đầy đủ và role scheduled/diagnostic/repair. Validator đọc dữ liệu thiếu metadata cũ và kiểm tra chặt khi field có mặt. Event nhóm mới dùng scoringVersion 6 và vẫn đọc được event nhóm version 5.
- Lượt học giới thiệu đủ nhóm nghĩa cần học. Lượt ôn chỉ hỏi nghĩa đã được giới thiệu, chọn kỹ năng đến hạn sớm nhất cho nhóm và dùng cùng kỹ năng cho các câu của nhóm. Mỗi nghĩa đến hạn ghi nhận scheduled một lần; nghĩa chưa đến hạn là diagnostic, câu hỏi lại là repair. Local, replay kỹ năng và cloud materialize đều bỏ diagnostic/repair khi tính lịch. Practice và Match giữ nguyên quy tắc không đổi box/dueAt/reviewedDay.
- Gom due/extra theo nhóm trước khi xáo câu, ưu tiên due để nghĩa bổ sung không chọn nhầm kỹ năng. Một nhóm từ chỉ ôn một kỹ năng/ngày. Từ còn nghĩa chưa giới thiệu không được tính đã qua; thẻ danh sách và trang Tiến độ chỉ hiện nhớ ổn định khi mọi mục học cần thiết đều ổn định.
- Kết quả mới nhất theo thời gian event và tie-break ID ổn định, không theo thứ tự nhận từ cloud: một lượt offline cũ gửi lên muộn không ghi đè kết quả mới hơn. Library dùng needsLearning để các từ đã lưu còn thiếu nghĩa bắt đầu lượt học, không bị chuyển sang practice chỉ vì primary đã tested.
- Nội dung học đổi làm fingerprint bundle đổi có chủ đích; phần đọc thêm/core/nguồn/review metadata không làm đổi fingerprint học. Không viết fingerprint mới vào event/session cũ. Session cũ khác fingerprint giữ kết quả và nhánh hiện có: thông báo cập nhật nội dung, cho kết thúc lượt cũ rồi bắt đầu lượt mới.

### Nhiễu, tra cứu và bản sửa Admin

- Pool nhiễu loại mọi mục học cùng Lexeme hoặc cùng chính tả chuẩn hóa dù khác sense/POS/wordId/sách, giữ bộ lọc cùng bài/đã học và nghĩa chồng/family hiện có. Thiếu nhiễu thì fallback/bỏ câu theo luật cũ. Bài tập practice không cấp kết quả qua của lượt học chính thức.
- WordContent hiển thị nghĩa đang học cùng ví dụ/cách dùng; chi tiết từ mở các nghĩa reviewed còn lại và phân biệt cần học/đọc thêm. Mở tra cứu không tạo tiến độ. Lượt từ đã lưu có thể trộn sách: tra các sách được từng question tham chiếu qua bookOfWord, không dùng catalog toàn cục.
- Bản sửa phẳng cũ của từ pilot không ghi đè dữ liệu từng nghĩa đã duyệt hoặc làm đổi hash khi chưa áp dụng. Giữ bản sửa trong danh sách Admin kèm nhãn chưa áp dụng và nút Hoàn tác; không âm thầm làm mất bản sửa. Trình sửa phẳng thông báo chưa hỗ trợ từ đã biên soạn theo nghĩa. Các bản sửa/từ ngoài pilot, ẩn/hiện và quyền reviewer hiện có tiếp tục hoạt động; không thay/deploy Firestore rules.

### Thẻ học

Giữ hệ màu và serif tiêu đề hiện có. Khi vùng nội dung thẻ đủ 680px, chia hai cột: trái là nghĩa/giải thích/ví dụ, phải là cách dùng/phân tích/họ từ. Tên từ và phát âm ở đầu thẻ; phần hành động ở cuối. Thẻ hẹp tự xếp một cột; thẻ không có nội dung bổ sung dùng một cột. Dialog chi tiết rộng tối đa 900px và dùng cùng component, không thêm chuyển động hay hiệu ứng trang trí.

### Kế hoạch và kiểm chứng

- [x] Nguồn/model/compiler có test reviewed filtering, nguồn/ID, projection và fingerprint học.
- [x] State machine, metadata optional, migration, local/replay/cloud và nhóm lịch ôn.
- [x] Tích hợp học/ôn/từ đã lưu, trạng thái nhóm và thẻ desktop/mobile.
- [x] Build/catalog, unit/E2E liên quan, lint/format; commit được tạo sau khi xác minh staging.

Review code độc lập đã hoàn tất. Sáu điểm tích hợp được kiểm tra và sửa: phiên học nhiều sách, due/extra chọn kỹ năng, báo bản sửa Admin không áp dụng, thứ tự event offline, stable theo tất cả nghĩa, Library học nghĩa còn thiếu. Các regression tests mới đã được chạy RED rồi GREEN cho năm helper/đường dữ liệu; Library có E2E riêng trong vocabulary-senses.spec.ts. Không triển khai cloud/deploy trong đợt này.

Kiểm chứng cuối: npm run build -- --webpack PASS, catalog b1aa331534d0 (600 nhóm từ / 50 bài, 0 cảnh báo; 798 câu bài tập). Lệnh npx vitest run với 22 file liên quan PASS 154 tests. npm run typecheck PASS; npm run lint PASS; Prettier check trên các file thay đổi PASS. Playwright với Edge trên bản production: 12 legacy cases PASS + 2 desktop-only cases SKIP trên mobile; vocabulary-senses.spec.ts PASS 8/8 sau khi sửa locator test cho nhãn phím tắt. Tổng các trường hợp liên quan: 20 PASS, 2 SKIP. Đã xem ảnh sáng/tối ở 1440 và 390; kiểm tra không tràn ngang và axe PASS. Không chạy/deploy Firebase hoặc push remote. Hai file untracked có sẵn README (1).md và build_roots.py không thuộc commit.

### Lexicon v2 và chuyển đổi theo từng từ

Nguồn chuẩn nằm trong 26 tệp `content/lexicon/a.json` đến `z.json`. Mỗi mục từ có ID `en:<text viết thường>` (từ đồng hình dùng hậu tố `~2`, `~3`), IPA US/UK, forms, family và các nghĩa có ID riêng. Mỗi nghĩa có rank primary/secondary, trạng thái draft/reviewed, nguồn và có thể có IPA riêng. Builder đối chiếu rootIds với kho gốc từ và kiểm tra ID trên toàn bộ bảng chữ cái.

Binding v2 lưu wordId, entryId và taught theo thứ tự. Khi mọi nghĩa taught đã reviewed và có ít nhất một primary reviewed, từ dùng dữ liệu chuẩn. Trước đó toàn bộ từ lấy từ bản phẳng. Report liệt kê binding chờ duyệt và các trường còn thiếu của draft. Thiếu ID taught là lỗi. Dữ liệu học chỉ xuất bản nghĩa reviewed.

Nghĩa học gồm taught rồi đến các primary reviewed còn lại, bỏ trùng. ID đầu giữ wordId, các ID bổ sung là `<bookId>:<wordId>:<senseId>`. Secondary reviewed ngoài taught dành cho tra cứu. Snapshot, progress và event cũ giữ nguyên. Pilot v1 vẫn dùng danh sách taught hiện tại qua adapter trong giai đoạn chuyển đổi. Nguồn biên soạn và dữ liệu phẳng cho Admin được lưu riêng theo sách, ngoài fingerprint catalog.

### Tiến độ và cảnh giới trong lượt học (2026-11-19)

- `Snapshot.cultivationSeen?: number[]` lưu các mốc từ thực trong `cultivationRealms` đã được ghi nhận. Đây là metadata hiển thị, được ghi cùng giao dịch trả lời khi số nhóm từ `tested` vượt mốc; không sửa event, box, dueAt hay reviewedDay. Không hiện lại các mốc đã đạt trước khi bắt đầu lượt.
- Sync patch/import nhận `cultivationSeen` optional và hợp nhất bằng tập hợp; lặp change, nhập guest hoặc đổi thứ tự hai thiết bị không nhân đôi mốc. Restore giữ semantics thế hệ hiện có. Snapshot schema 2 cũ không có field vẫn hợp lệ.
- Màn đột phá là trạng thái tạm của store trên thiết bị vừa lưu câu trả lời. Marker đã lưu trước khi màn xuất hiện; reload hoặc nhận sync không phát lại. Chỉ nút Tiếp tục đóng màn; shortcut không chuyển câu trong lúc màn này mở. Không thêm câu hoặc đổi `sessionId:index`.
- `StudySession.progressBaseline?: {learnedIds, stableIds}` lưu ID nhóm từ lấy từ progress/events thực lúc bắt đầu lượt. Tổng kết đếm chênh lệch trên những nhóm có trả lời trong lượt, dùng `isWordStable`/`replaySkills` hiện có cho hai kỹ năng; không đếm lại từ ổn định sẵn. Lượt cũ thiếu baseline hiện thông báo thiếu dữ liệu đầu lượt thay vì tự tạo số liệu.
- Thanh tu vi dùng đúng `countLearnedWords` và `cultivationOf`; không gắn thưởng với lịch ôn. Practice/Match không tạo tiến độ học mới hoặc nâng lịch ôn. Không đổi scoringVersion hay fingerprint catalog.

### Pilot ngữ cảnh bài 1 và 19 (2026-12-03)

- Chốt bổ sung của người dùng thay thế mục 5.4 ban đầu: mọi từ đến hạn vẫn có câu ôn kỹ năng bắt buộc, kể cả từ ổn định. Passage là lần gặp thêm; hộp ≥4 chỉ ưu tiên chọn passage phù hợp, không phải nhãn ổn định. Không áp tỷ lệ 60/40 làm mất câu ôn. Nhãn ổn định vẫn theo hai kỹ năng hộp ≥5.
- Nguồn `content/books/toeic-600/passages/{1,19}.json` giữ `draft`. Chỉ passage `reviewed` hợp lệ được dùng. Admin duyệt/hạ về draft qua payload ngữ cảnh trong loại `exercise` của `contentEdits` hiện có; không thêm collection hoặc đổi rules. Override này không đổi catalog version, fingerprint hay pack câu cũ. Từ chưa có nghĩa chuẩn dùng nghĩa phẳng hiện có; pattern lấy từ nghĩa đã reviewed và thuộc taught. Bài 1 dùng pattern của `establish/found`; bài 19 có pattern theo nghĩa được dạy. Duyệt passage không tự duyệt nghĩa hoặc thay bindings.
- `Question.context?` và `StudySession.contextPrelude?` là metadata optional, đóng băng passage/version/nội dung/ID từ đích trong lượt. Các ID nghĩa bổ sung được giải theo learningItems hiện có. Dữ liệu cũ thiếu field vẫn đọc nguyên vẹn. Lượt học reviewed đọc đoạn → thẻ → gõ một lần cho từng learning item hiện có → email cloze bổ sung; kiểm tra nghĩa/repair hiện có vẫn được giữ. Bài chưa có passage reviewed giữ nguyên dạng cũ.
- Sáu kind mới: passage-question, email-cloze, collocation, response-choice, listen-question, write-sentence. Event của chúng dùng `scoringVersion: 7`, `mode: practice`, `contextEvidence?` có passageId/version/type/targetIds. Các kind cũ tiếp tục scoringVersion 6, không chấm lại dữ liệu lịch sử. ID event vẫn `sessionId:index`, schema snapshot vẫn 2, IndexedDB vẫn vocab-learn-v2. Câu bổ sung được nối sau câu bắt buộc, không chèn hoặc đổi index đã cấp.
- Evidence đúng đọc/nghe ghi toàn bộ targetIds của đoạn; trả lời sai vẫn lưu lần thử nhưng targetIds rỗng. Email cloze và collocation gõ ghi recall-in-context; collocation chọn và câu đáp ghi recognition-in-context. Tất cả evidence bị loại khỏi cập nhật WordProgress và lịch hai kỹ năng, cả lúc trả lời cục bộ lẫn replay cloud. Không đổi box/dueAt/reviewedDay/correct/incorrect của progress.
- write-sentence chỉ kiểm tra có từ đích/dạng từ trong câu tối thiểu bốn từ; không tự kết luận đúng ngữ nghĩa/ngữ pháp. Hiện hai mẫu rồi nhận tự đánh giá again/okay/confident; lưu nguyên câu (tối đa 1000 ký tự) trong evidence. Event này không được tính vào điểm đúng/sai hoặc tổng câu chấm; tự đánh giá không đổi lịch ôn. Tiến độ hiển thị mười câu đã viết gần nhất để xem lại.
- Snapshot/backup cũ, dữ liệu mới, ID chống trùng, thiếu/sai metadata và replay hai lần được kiểm tra bằng test. Quyền reviewer Admin không được nới hoặc thêm đường tắt phục vụ kiểm thử.

### Ôn xen trên Hôm nay

- `Question.todayRecap?: true` chỉ áp dụng cho câu gõ trong lượt `learn` mở từ Hôm nay. Khi tải lại, câu ôn xen bỏ qua thẻ giới thiệu. Câu này ghi một event `practice` và dùng chung cách chấm câu gõ. Bộ đếm đúng/sai cập nhật như lượt luyện, lịch ôn giữ nguyên. Snapshot cũ thiếu field tiếp tục đọc được.
- Passage trong lượt học chỉ thêm câu có `wordId` thuộc danh sách learning item của lượt. Lượt ôn từ Hôm nay có tối đa 15 câu sau khi gắn ngữ cảnh và giữ trọn nhóm nghĩa. Từ đã học sai nghĩa trong lượt ôn gặp lại theo lịch ôn. Sense repair ngay trong lượt chỉ áp dụng cho mục từ mới.

### Pilot bài học 5 chặng

- `StudySession.learnFlow?` giữ hoạt động đã tạo, vị trí đang làm, kết quả đoán trước thẻ và ID từ cần thử lại. Các hoạt động nhóm chỉ lưu tiến độ trong lượt. Câu gõ cuối lượt giữ cách chấm hiện hành và ID `sessionId:index`. Lượt cũ tiếp tục dùng chuỗi thẻ và câu đã lưu. Passage đã duyệt vẫn có thể mở trước hoạt động nhóm.
- Lượt học chính bắt đầu bằng một nghĩa primary đã duyệt, ưu tiên nghĩa sách dạy nếu cũng là primary. Nghĩa khác hiện trong thẻ. Ôn từ Hôm nay dùng một nghĩa cho mỗi từ, ưu tiên nghĩa cần học chưa kiểm tra rồi nghĩa khác đã đến hạn. `senseCheck.firstReview?: true` khởi tạo box 1 cho nghĩa lần đầu gặp trong lượt ôn, giữ ID mục học và lịch của các nghĩa trước. Replay đồng bộ dùng cùng quy tắc.
- `settings.shortLearn?` bỏ hoạt động kéo từ và phát âm. Cài đặt và marker lần ôn đầu đọc được cùng snapshot schema 2 cũ.
- Mỗi tệp `content/books/toeic-600/lessons/{1,2}.json` có năm trạng thái duyệt riêng. Admin lưu qua `exercise~toeic-600~lesson-pilot:<id>` trong `contentEdits`. Các override này nằm ngoài fingerprint catalog và pack câu cũ. Khi chưa có chặng reviewed, đường dẫn bài tiếp tục mở giao diện hiện tại.
- Tiến độ từng chặng lưu trên thiết bị và tách theo hồ sơ học. Chặng từ vựng dùng lượt learn, kết quả các câu chốt được lưu trong lịch sử. Các chặng khác ghi event practice cho câu có wordId, dùng ID `sessionId:index` và giữ lịch ôn hiện tại. Điểm chặng gồm cả câu hiểu bài, dù câu đó không có wordId.
- `node scripts/generate-lesson-draft.mjs 2 --prompt` xuất prompt kèm ID từ cho công cụ AI offline. Dùng `--from <file>` để kiểm tra JSON nhận được hoặc `--with <program>` để truyền prompt qua stdin cho công cụ cục bộ. Script xuất JSON draft ra stdout để so diff trước khi cập nhật nguồn.

Kiểm chứng pilot: `npm test` pass 364 test, 19 test emulator không chạy vì chưa bật emulator; `npm run typecheck`, lint, Prettier và production build webpack pass. 62 E2E liên quan học/ôn/nhập/đồng bộ tab/ngữ cảnh pass trên Chromium desktop và mobile. Sau khi soát ảnh và sửa bố cục đáp án, 10 E2E ngữ cảnh chạy lại pass, có axe và kiểm tra nội dung lựa chọn nằm trong nút. Ảnh trước ở `outputs/redesign/before-part-5` (checkout `5d4d08d`); ảnh sau ở `outputs/redesign/part-5`, đủ sáng/tối và 1440/390px. Không ghi Firestore thật hoặc tự duyệt hai bản nháp; phần ghi Admin cần phiên reviewer để kiểm chứng thực tế.

## 8. Từ điển dùng chung và làm sạch nghĩa (2026-12-26)

Ba lớp dữ liệu, mỗi lớp một việc:

- `content/dictionary/a.json` đến `z.json`: 4.105 từ, 4.906 nghĩa nhập từ vocab-learn bằng `scripts/import-dictionary.mjs`. Nguồn và giấy phép ở `ATTRIBUTION.md`. Mọi nghĩa nhập vào có `origin: "dictionary"`, `status: "draft"`.
- `content/books/toeic-600/dictionary.json`: mỗi từ trong sách nối tới một mục từ (`entryId`) và các nghĩa trùng với nghĩa đang dạy (`senseIds`). `edit` tùy chọn sửa `pos`, `meaning`, `definition`, thêm `also` (cách dùng khác cùng từ) và `firstExample` (câu ví dụ đứng đầu). Không sửa được ID, bài hay chính tả.
- `public/dictionary/`: file sinh ra, tải khi cần. Một file mỗi chữ cái, một file mỗi bài (`toeic-600/<bài>.json`), `index.json` để tìm.

Quy tắc:

- Nghĩa `draft` chỉ để đọc, luôn kèm ghi chú chưa duyệt; không vào LearningItem, câu hỏi, lịch ôn hay pool nhiễu.
- Từ điển không nằm trong catalog và fingerprint. Chỉ `edit` làm đổi catalog.
- `senseIds` rỗng nghĩa là từ điển thiếu nghĩa đang dạy: builder thêm nghĩa của sách vào mục từ với `origin: "book"`. 121 từ sách không có trong từ điển được tạo mục từ mới theo cách này, nên cả 600 từ đều có ít nhất một nghĩa nối tới.
- `Word.also` là field optional. Bản lưu và bản sửa Admin không có field này vẫn hợp lệ.
- Snapshot, ID từ, event, box và lịch ôn giữ nguyên, không có migration. Lượt đang dở của catalog cũ dùng màn "Nội dung bài học đã cập nhật" sẵn có.

## 9. Đoạn phim đoán nghĩa và đặt câu (2026-12-26)

- `content/books/toeic-600/clips.json`: mỗi mục là một đoạn của video YouTube cho một từ (`wordId`, `video`, `start`, `end` tính bằng giây, `form` đúng như trong lời thoại, `line.en/vi`, `scene`, `clue`, `source`). Chỉ lưu mã video và mốc giây, không tải hay lưu phim. Validator: `scripts/lib/clip-content.mjs`. Hiện có 29 từ: bài 32 (7), 42 (5), 24, 27, 31, 40, 49 (mỗi bài 3) và 29 (2), nguồn VOA Learning English.
- Bài có ít nhất một đoạn phim mở bằng lượt nhóm sẵn có (`startGroupedLearn`): đoán nghĩa, thẻ từ, nghe, nối, ghép, điền, xếp câu, rồi câu chốt. Bài chưa có phim giữ luồng cũ.
- Bước `guess` giữ nguyên cấu trúc. Từ có phim dùng lời thoại làm `prompt` và `form` làm `target`; từ không có phim dùng câu trong sách. Giao diện chỉ hiện phim khi lời thoại trong bước đã lưu trùng `line.en`, nên lượt đang dở không lệch khi sửa clip. Không có migration.
- YouTube lỗi hoặc bị chặn thì lời thoại vẫn hiện dạng chữ và vẫn trả lời được. Đoán đúng hay sai không ghi event, không đổi box.
- `content/books/toeic-600/writing.json`: tình huống và hai câu mẫu cho bài tập "Đặt câu". Từ không có mục riêng dùng câu gợi ý chung và ví dụ trong sách. Bài dùng câu hỏi `write-sentence` và bằng chứng `self-written` sẵn có, chỉ kiểm tra có dùng từ hoặc dạng từ (`familyForms`), không chấm ngữ pháp, không đổi box hay lịch ôn.
- `content/books/toeic-600/review-sentences.json`: câu mới cho lượt ôn, mỗi từ ít nhất hai câu không trùng câu trong sách, phim hay câu mẫu (validator chặn trùng). Mỗi lần ôn lấy câu kế tiếp. Chỉ đổi `prompt` của câu ôn: câu nhận nghĩa thêm ngữ cảnh, câu tự nhớ thành điền từ (`cloze`). Từ, đáp án, kỹ năng, box, dueAt và cách chấm không đổi. Hiện có đủ 12 từ của các bài 24, 27, 29, 31, 32, 40, 42 và 49 (trừ `file-24` vì tách theo nghĩa); từ khác giữ câu cũ. Từ tách theo nghĩa chưa hỗ trợ.

## 10. Thử thách mỗi ngày (2026-12-26)

- Hai bài ngoài bài học: `/daily/part-5` (5 câu) và `/daily/dictation` (5 câu, 2 câu từ phim và 3 câu giọng máy). Chỉ có cho sách `toeic-600`.
- `content/books/toeic-600/part5.json`: câu tự viết, bốn lựa chọn, có bản dịch (`vi`) và giải thích (`why`). Câu `word-form-choice` trong gói bài cũ được dùng lại; chúng không có giải thích nên hiện họ từ. `content/books/toeic-600/dictation-films.json`: địa chỉ tệp của VOA cho các đoạn đã có trong `clips.json` (mốc giây trùng với bản YouTube), không lưu phim trong repo. Khung phim cắt 30% dưới vì VOA in sẵn phụ đề. Validator: `scripts/lib/daily-content.mjs`.
- Chọn câu: câu ít gặp nhất trước, rồi từ đã học, rồi bài đang học; mỗi từ một câu. Bộ câu và chữ đã gõ lưu ở `localStorage` `vocab:daily:<loại>:<profile>:<sách>` theo ngày, không đồng bộ. Máy khác vẫn biết đã làm xong nhờ event.
- Mỗi câu ghi một event `practice` có sẵn (`cloze-choice`, `word-form-choice` hoặc `listen-type`), `sessionId` là `daily-<loại>-<ngày>-<số câu>` nên không ghi trùng. Nghe chép chỉ chấm vào event ô của từ trong bài. Có tính chuỗi ngày và số lần đúng/sai của từ đã học; không đổi box, dueAt, lượt đang mở hay lịch sử lượt. Không có trường mới, không migration.

## 11. Đã làm: lộ trình cho người mất gốc

Ngày 26/12/2026. Quyển thứ hai `mat-goc`: 10 bài, 100 từ thông dụng, 4 chủ đề (`me`, `home`, `out`, `study`). Quyển TOEIC vẫn là mặc định; ID, tiến độ và fingerprint `f572d3ae21a8` không đổi. Người học đổi lộ trình bằng `settings.bookId`.

- `content/books/mat-goc/words.json`: chủ đề, bài và từ viết đúng dạng catalog. ID là `mat-goc:<từ>-<bài>`. Mỗi từ dạy một nghĩa, nghĩa không trùng nhau trong quyển, có hai câu ví dụ.
- `dictionary.json`: nối từng từ với nghĩa tương ứng trong từ điển, cùng dạng với quyển TOEIC.
- `clips.json`, `writing.json`, `review-sentences.json`: cùng dạng và validator với quyển TOEIC (mục 8 và 9). Mỗi bài có 3 đoạn phim, ít nhất một đoạn nằm trong 5 từ đầu.
- Thử thách mỗi ngày (mục 10) vẫn chỉ dành cho TOEIC.
- Nội dung do AI viết, trạng thái `draft`, chưa có người duyệt.

## 12. Sửa dữ liệu bài tập, mục Luyện tập và dạng bài mới (26/12/2026)

- **Sửa dữ liệu sách:** `content/books/toeic-600/corrections.json` (câu Part 5, ví dụ, đồng nghĩa/trái nghĩa) được `scripts/lib/book-corrections.mjs` áp khi chạy `data:catalog`. Không sửa trực tiếp file sinh ra. ID câu và ID từ không đổi.
- **Cặp từ dễ lẫn:** `confusable.json` liệt kê các cặp cùng bài có thể cùng đúng trong một câu; hai từ của một cặp không bao giờ là đáp án nhiễu của nhau. `src/data/exercise-audit.test.ts` kiểm tra mọi bài, mọi dạng của cả hai sách.
- **Ba `Question.kind` mới, chỉ ở mode `practice`:** `arrange` (`answer` và `tiles` là cùng một tập mảnh câu, `sourceId` là `arrange:<wordId>`), `listen-meaning` (4 nghĩa), `listen-cloze` (một chỗ trống; âm thanh là cả câu, lấy qua `audioText`). Nhóm kind dùng chung nằm ở `src/domain/question-kinds.ts`. Bản web cũ không đọc được snapshot có ba kind này cho tới khi tải lại trang.
- **Chia động từ** dùng lại kind `word-form`, câu nằm ở `content/books/<sách>/verb-forms.json`, `sourceId` là `verb:<wordId>`, có thêm `note` (vì sao dùng dạng đó) và `translation`, đều không bắt buộc. Câu do Claude viết, chưa có người duyệt.
- **Luyện tập** (`/practice`, `src/data/practice.ts`): chọn nhóm từ, dạng bài, số câu; lượt có `returnTo: "/practice"`. Không tạo progress mới; ảnh hưởng tới lịch ôn xem mục 13.
- **Học từ câu sai:** trong lượt có `returnTo: "/practice"`, câu trả lời sai được thêm lại một lần vào cuối `session.questions` (`src/domain/practice-repeat.ts`), mỗi lần trả lời vẫn là một event riêng. Lượt khác không đổi. Khi sai, màn trả lời nói từ vừa chọn nghĩa là gì và chỗ trống cần từ loại nào (`src/data/explain-choice.ts`), chỉ khi sách có dạy từ đó. Câu sai hiện thêm thẻ từ ngay dưới đáp án; câu đúng qua luôn.
- **Luồng Luyện tập (trộn nhiều dạng):** mặc định lấy từ ngẫu nhiên cả quyển, không cần học trước; người học có thể đổi sang từ đã học, hay sai, đến hạn, đã lưu, theo bài hoặc chủ đề. `wordLevels` xét lần trả lời gần nhất (mọi mode): sai là `missed`; từ đã tới mốc 30 ngày là `known`; còn lại `met`. `pickWords` lấy tối đa 40% từ `missed`, rồi từ mới và `met`; từ `known` chỉ dùng khi hết từ khác. Từ chưa gặp không bị hỏi gõ chỉ từ nghĩa. Nối từ và Đặt câu chỉ chọn riêng. Kết quả có nút “Luyện tiếp”. Không thêm trường nào vào snapshot.

## 13. Lịch ôn mới (26/12/2026)

Chủ dự án duyệt ngày 26/12/2026. Thay các câu "sai về hộp 1" và "practice không đổi box/dueAt" ở những mục trước. Luật nằm một chỗ, `src/domain/schedule.ts`; trả lời trực tiếp, `replaySkills` và sync cùng gọi vào đó.

- Sáu mốc giữ nguyên: 1, 3, 7, 14, 30, 60 ngày. Đúng khi đến hạn thì lên một mốc.
- Sai thì lùi một mốc. Sai ở hai ngày có trả lời liên tiếp thì về mốc đầu. Đúng ở một ngày sau xoá lần sai trước; câu hỏi lại trong cùng ngày thì không xoá.
- Mỗi ngày một từ chỉ đổi mốc một lần, tính chung mọi mode.
- Câu `assisted` (gợi ý quá mức) giữ nguyên mốc và hẹn lại khi đến hạn, kể cả khi điền sai, vì event không phân biệt được hai trường hợp.
- **Luyện tập có tính:** sai lùi mốc bất kỳ ngày nào, đúng chỉ lên mốc khi từ đến hạn. Chỉ các dạng hỏi đúng từ đó (`PRACTICE_KINDS`); nối từ, xếp câu, ghép từ, đồng nghĩa, bài ngữ cảnh và thử thách hằng ngày (`daily-…`) không đổi lịch. Luyện từ chưa học không tạo progress, nên số từ đã học và bảng xếp hạng giữ nguyên.
- Câu luyện trước `PRACTICE_COUNTS_SINCE` không tính, vì lúc đó web hứa không đổi lịch.
- Không có trường mới trong snapshot hay event; `missedLastDay` đọc lần sai trước từ nhật ký. Lịch theo kỹ năng và tài khoản đồng bộ được tính lại từ nhật ký theo luật mới; test so với luật cũ trên nhật ký ôn sinh ngẫu nhiên không thấy từ nào thấp hơn mốc cũ. Tab còn chạy bản web cũ tính theo luật cũ cho tới khi tải lại.

## 14. Sửa theo lần dùng thử của chủ dự án (27/12/2026)

Mục này thay các câu nói khác đi ở mục 4 (đồng nghĩa, gợi ý) và mục 12 (nhóm từ, tỷ lệ).

- **Bài đang học được giữ khi luyện tập:** snapshot có thêm trường không bắt buộc `parked` (một `StudySession` chưa xong, không phải mode `practice`). Mở lượt luyện thì lượt học chuyển vào `parked`; `resume()` đưa nó trở lại. Lượt luyện dở được thay bằng lượt mới vì câu đã trả lời đã nằm trong nhật ký. Chỗ nào cần biết "đang học dở gì" thì hỏi `src/domain/open-session.ts`, không đọc thẳng `session`. Schema vẫn là 2.
- **Gõ thẳng vào chỗ trống:** câu có một chỗ trống đặt ô chữ ngay trong câu, số ô bằng số chữ của đáp án.
- **Gợi ý theo nấc** (`studyHintOffers`): một nút, mỗi lần bấm mở bước nhẹ nhất còn lại: câu ví dụ hoặc định nghĩa (miễn phí), chữ cái từ trái sang trong hạn mức 30%, rồi tới các bước tính `assisted` (gợi ý nghĩa thứ hai, nghe phát âm, thêm chữ, bỏ hai đáp án). Nút ghi rõ khi bước kế tiếp bị tính là chưa nhớ. Câu chọn nghĩa và chọn từ có gợi ý `example` và không có "Xem lại từ", vì thẻ từ lộ đáp án. Không còn tạo `prefix`/`suffix`; snapshot cũ có chúng, hoặc có chữ mở theo thứ tự xáo cũ, vẫn đọc được.
- **Luyện tập:** nguồn "Từ đã học" đứng đầu và chọn sẵn; chưa học từ nào thì là "Cả quyển". Chọn được từng từ, một hoặc nhiều dạng, và số câu. Dạng "Nối từ" chỉ đi một mình vì validator không cho trộn. Tỷ lệ trong `pickWords`: 60% chưa thuộc, 25% đến hạn, 15% còn lại; nhóm có từ chưa gặp thì 40% chưa thuộc, 20% đến hạn, 40% còn lại. Thiếu nhóm nào thì nhóm khác bù. Tỷ lệ này không hiện cho người học.
- **Part 5 trong Luyện tập** (`src/data/part5.ts`): 300 câu của sách và 48 câu tự viết có giải thích, hiện là bản nháp. Không đổi lịch ôn.
- **Đồng nghĩa:** đề là một từ hoặc cụm dễ, đáp án là từ của bài. Cặp nằm ở `content/books/toeic-600/easy-synonyms.json` (404 cặp do Claude viết, chưa có người duyệt); từ không có cặp thì không có câu. Không tạo mới `synonym-context` và hướng trái nghĩa; lượt cũ vẫn đọc được.
- **Xếp câu:** 4 đến 5 mảnh theo cụm từ, câu tối đa 12 từ. Không còn trong lượt học từ mới; ở lượt trộn chỉ dùng cho từ trả lời đúng lần gần nhất.
- **Kiến thức:** nhóm chủ đề và câu mẫu trên thẻ nằm ở `src/features/knowledge/note-groups.ts`; bài mới chưa xếp nhóm rơi vào "Bài khác". Dấu "Đã đọc" lưu ở localStorage, không đồng bộ.

## 15. Hai cách học: theo bài và Thử thách ngày (27/12/2026)

Chủ dự án duyệt bản mẫu ngày 27/12/2026. Mục này thay phần mô tả các bước của lượt học ở mục 7 và 9, và cách vào `/daily` ở mục 10. Schema snapshot vẫn là 2, ID từ và ID event không đổi.

**Học theo bài.** Mọi nút học từ mới (Hôm nay, Bài học, Thư viện, Gốc từ, chặng từ vựng) mở cùng một lượt qua `beginGroupedLearn`. Riêng trang mẫu Hành trình còn dùng kiểu cũ.

- Ba chặng: đoán và gặp từ, flashcard, gõ lại. `learnFlow.steps` có thêm `choose` (chọn từ hợp với câu), `hear` (nghe rồi chọn nghĩa) và `flash` (lật thẻ). Lượt mới không tạo `listen`, `match`, `tiles`, `drag`, `arrange`, `speak`, nhưng validator và giao diện vẫn đọc được để lượt lưu trước đó học nốt.
- Hai chặng đầu không ghi event. Nút "Đã biết từ này, bỏ qua" bỏ các bước còn lại của từ, từ đó vẫn được gõ một lần.
- Chặng gõ: mỗi từ một câu điền chỗ trống, thêm tối đa hai câu chia động từ và một câu nghe điền. Câu sai được hỏi lại một lần ở cuối. Câu nghe trong lượt học ghi event mode `practice`; các câu khác ghi `learn`.
- Từ nhiều nghĩa học mỗi lượt một nghĩa (`nextLearnSense`): nghĩa chính trước, rồi nghĩa chưa kiểm tra, rồi nghĩa sai gần nhất. Kết quả `unintroduced` của một lượt không còn làm từ bị coi là chưa học khi mọi nghĩa đã kiểm tra.
- Đoạn đọc mở đầu (`contextPrelude`) không gắn vào lượt mới. Lượt cũ có đoạn này vẫn mở được, và "Luyện trong ngữ cảnh" giữ nguyên.

**Thử thách ngày** (`/daily`, `/daily/story/<ngày>`), chỉ cho sách `toeic-600`.

- `content/books/toeic-600/stories.json`: mỗi mục có `title`, `scene`, `text`, `translation`, ba `words` (`wordId`, `why`) và `status`. Trong `text`, từ được đánh dấu `{wordId|dạng trong câu}`. Validator `validateStories` chặn từ trùng giữa các đoạn, từ tách theo nghĩa và đoạn quá 70 từ. 30 đoạn đầu do Claude viết, là bản nháp, chưa có người duyệt.
- Đoạn của một ngày là `storyIndex(ngày)`, tính từ `FIRST_STORY_DAY` (01/12/2026) và quay vòng. Thêm đoạn mới làm đổi thứ tự vòng, nên chỉ thêm vào cuối tệp.
- Mỗi câu trả lời là một event riêng, `sessionId` là `story-<ngày>-<số thứ tự>`. Từ chưa học ghi mode `learn` và có lịch ôn từ ngày mai; từ đã học ghi `practice`, theo luật ở mục 13. Bài đang học dở không bị động tới.
- Lịch tháng đọc từ event: trả lời đúng trong ngày đó là đúng ngày, trả lời sau là làm bù. Làm bù chỉ lấp lịch, không nối lại chuỗi ngày.
- Part 5 và Nghe chép ở mục 10 giữ nguyên, nằm dưới lịch.

## 16. Đoán nghĩa có gợi ý, nghĩa phổ biến và hình của từ (02/01/2027)

Yêu cầu của chủ dự án ngày 02/01/2027. Mục này thay phần từ nhiều nghĩa ở mục 15. Schema, ID từ và ID event không đổi.

- **Nghĩa phổ biến:** `coreItems(word)` (`scripts/lib/learning-items.mjs`) là các nghĩa phải học. `needsLearning`, `nextLearnSense`, "Nhớ ổn định" và `requiredItemIds` của câu mới chỉ tính các nghĩa này. 14 nghĩa trong danh sách `introduced` chỉ được giới thiệu trên thẻ từ: không có câu hỏi trong lượt học hay lượt ôn. Ai đã học một nghĩa như vậy trước ngày này thì vẫn giữ tiến độ và vẫn được ôn nghĩa đó (`reviewItems`). Danh sách do Claude chọn, chưa có người duyệt.
- **Gợi ý khi đoán:** ba nấc, xem hình, định nghĩa tiếng Anh, bỏ hai đáp án sai (`GuessHints`). Không ghi event, không lưu, không tính điểm. Dùng chung cho lượt học theo bài và Thử thách ngày.
- **Đoán là tuỳ chọn:** "Xem nghĩa luôn" mở thẻ mà không cần đoán. `settings.skipGuess?` tắt hẳn: các bước `guess` vẫn nằm trong `learnFlow.steps`, nhưng `index` bỏ qua chúng, nên bật tắt giữa lượt không làm hỏng lượt đang lưu. Cài đặt này đồng bộ; bản web cũ còn mở không đọc được trường này và cần tải lại.
- **Hình của từ:** `src/data/word-pictures.json` ghép ID từ với một đến ba hình trong `public/pictures` (Fluent Emoji của Microsoft, giấy phép MIT, kèm `LICENSE.txt`). Từ trong sách nào cũng phải có hình, test `word-pictures.test.ts` kiểm tra. Hình chỉ để gợi nhớ nên ẩn với trình đọc màn hình. Flashcard chỉ hiện hình ở mặt sau.
- **Thẻ lúc học** là `LearnCard`: hình, từ, nghĩa, một câu. Phần còn lại nằm trong "Xem thêm về từ này". `WordContent` chỉ còn dùng cho hộp tra từ và thư viện.
