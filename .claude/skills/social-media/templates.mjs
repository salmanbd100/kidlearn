/** Width and height in pixels. */
export const SIZES = {
  post: [1080, 1350],
  story: [1080, 1920],
  cover: [1280, 720],
};

/** Tag and accent colour of each template; the colours are the brand brief's. */
const LOOKS = {
  puzzle: { tag: "🧩 ধাঁধার আসর", accent: "#8B5CF6", tint: "#EFE8FD" },
  answer: { tag: "✅ উত্তর", accent: "#34D399", tint: "#DDF7EC" },
  tip: { tag: "🏠 বাড়িতে শিখি", accent: "#FFC93C", tint: "#FFF1CC" },
  why: { tag: "💙 কেন KidLearn", accent: "#36B3F5", tint: "#DDF1FD" },
  cover: { tag: "", accent: "#36B3F5", tint: "#DDF1FD" },
};
export const TEMPLATES = Object.keys(LOOKS);

/** Names for the choices of a puzzle, so a parent can answer in a comment. */
const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ"];

const html = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "<br>");

/** One picture as a web page. `heading`, `text`, `points`, `step`, `tag` and `art` are all optional but heading. */
export function picturePage(picture, wordmark) {
  const [width, height] = SIZES[picture.size ?? "post"];
  const { accent, tint, tag } = LOOKS[picture.template];
  const isCover = picture.template === "cover";
  const label = picture.tag ?? tag;
  const points = (picture.points ?? [])
    .map((point) => `<li>${html(point)}</li>`)
    .join("");

  const isLettered = picture.template === "puzzle" && picture.art.length > 1;
  const art = picture.art
    .map((src, i) => {
      const letter = isLettered ? `<figcaption>${LETTERS[i]}</figcaption>` : "";
      return `<figure><img src="${html(src)}">${letter}</figure>`;
    })
    .join("");

  return `<!doctype html><html lang="bn"><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@500;700;800&display=block">
<style>
* { box-sizing: border-box; margin: 0; }
body { width: ${width}px; height: ${height}px; overflow: hidden; position: relative; background: #FFFDF7; color: #2B2A4A;
  font-family: "Baloo Da 2", "Kohinoor Bangla", sans-serif; }
.blob { position: absolute; border-radius: 50%; background: ${tint}; }
main { position: relative; height: 100%; padding: ${isCover ? "56px 64px" : "64px 72px 48px"}; display: flex;
  flex-direction: column; gap: 28px; }
.tag { align-self: flex-start; font-weight: 700; font-size: 40px; line-height: 1; padding: 20px 32px 16px; border-radius: 99px;
  background: ${tint}; border: 4px solid ${accent}; }
.body { flex: 1; min-height: 0; display: flex; flex-direction: ${isCover ? "row" : "column"}; gap: 32px; align-items: center; }
.words { width: 100%; ${isCover ? "flex: 1;" : ""} }
h1 { font-weight: 800; font-size: ${isCover ? 92 : 84}px; line-height: 1.22; }
p, li { font-weight: 500; font-size: 50px; line-height: 1.4; }
h1 + p, h1 + ul { margin-top: 20px; }
ul { list-style: none; padding: 0; display: grid; gap: 20px; }
li { background: #fff; border-left: 14px solid ${accent}; border-radius: 20px; padding: 20px 32px 16px; }
.step { display: inline-grid; place-items: center; width: 104px; height: 104px; border-radius: 50%; background: ${accent};
  font-weight: 800; font-size: 64px; line-height: 1; padding-top: 10px; margin-bottom: 16px; }
.art { flex: ${isCover ? "0 0 46%" : "1"}; min-height: 0; width: 100%; ${isCover ? "height: 100%;" : ""} display: flex; gap: 24px;
  align-items: center; justify-content: center; }
figure { min-width: 0; flex: 0 1 auto; max-width: 100%; max-height: 100%; height: 100%; display: flex; flex-direction: column; gap: 16px;
  align-items: center; justify-content: center; }
figure img { min-height: 0; max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 36px; border: 5px solid ${tint};
  background: #fff; }
figcaption { flex: none; display: grid; place-items: center; width: 92px; height: 92px; border-radius: 50%; background: ${tint};
  border: 4px solid ${accent}; font-weight: 800; font-size: 54px; line-height: 1; padding-top: 8px; }
footer { display: flex; align-items: center; justify-content: space-between; font-weight: 700; font-size: 40px; }
footer img { height: 62px; }
</style>
<div class="blob" style="width:${width * 0.55}px;height:${width * 0.55}px;right:-${width * 0.2}px;top:-${width * 0.22}px"></div>
<div class="blob" style="width:${width * 0.4}px;height:${width * 0.4}px;left:-${width * 0.18}px;bottom:-${width * 0.16}px"></div>
<main>
${label ? `<div class="tag">${html(label)}</div>` : ""}
<div class="body">
<div class="words">
${picture.step ? `<div class="step">${html(picture.step)}</div>` : ""}
<h1>${html(picture.heading)}</h1>
${picture.text ? `<p>${html(picture.text)}</p>` : ""}
${points ? `<ul>${points}</ul>` : ""}
</div>
${picture.art.length ? `<div class="art">${art}</div>` : ""}
</div>
<footer><img src="${html(wordmark)}"><span>kidlearn.net</span></footer>
</main>
<script>
// Shrink the words until everything fits, but never the drawing below a third of the picture.
const all = [...document.querySelectorAll("h1, p, li")];
const words = document.querySelector(".words");
const body = document.querySelector(".body");
const hasArt = ${picture.art.length > 0};
const room = () => body.clientHeight * (hasArt && !${isCover} ? 0.55 : 1);
document.fonts.ready.then(() => {
  for (let i = 0; i < 60 && (words.scrollHeight > room() || words.scrollWidth > words.clientWidth); i++)
    for (const one of all) one.style.fontSize = parseFloat(getComputedStyle(one).fontSize) * 0.97 + "px";
});
</script></html>`;
}
