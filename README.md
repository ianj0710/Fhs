# Fitzalan 2035 • Sketch Lab

A teacher-led 25-minute Year 7 lesson about emerging uses of AI. The 21 screens include a bilingual arrival prompt, paired votes, a collaborative drawing classifier and a real-or-generated picture quiz. No external AI API or pupil accounts.

## Connect to Cloudflare Pages

1. Create a Pages project connected to this GitHub repository. Use production branch `main`, framework **None**, repository root, build command **blank** and build output directory `public`. Keep the root at the repository level so Pages discovers `functions/class-api.js`.
2. Create a dedicated, empty Cloudflare D1 database, for example `fhs-lesson`. In the Pages project's production settings add a D1 binding with variable name `DB` and select that database. Tables are created on the first successful teacher sign-in.
3. Under **Settings → Variables and Secrets**, add an encrypted secret named `TEACHER_PASSWORD`. Choose a long unique password and keep it out of GitHub. Set this on production. Use separate settings and storage if enabling previews.
4. Redeploy after adding the binding and secret. Add `ai.sjclearn.com` under **Custom domains** in Pages and follow the DNS prompts. The app uses relative URLs so the pages.dev address works too.
5. Open the homepage and choose **Start as teacher**. Test with **Try pupil view** or another computer. Share the six-digit code and the pupil address `https://ai.sjclearn.com/?join`. Check the actual classroom network before the session.

## Classroom operation

Keep the teacher tab open. Its room control key stays in the tab's session storage. Pupil screens poll every 1.6 seconds. Use the green button to release each task. The discussion reveal only changes the board. Leave time to submit before changing slides. Keep each pupil in one tab for matched votes. Joined counts sessions, including anyone who has left.

The code allows anyone with it to join. Use anonymous, non-personal sketches only. Drawing submissions may appear in the gallery and in model matches. Gallery visibility does not remove training data. End lesson deletes the room and its entries. Abandoned rooms become inaccessible after two hours and are cleared on the next successful room creation. No scheduled deletion job is included.

## Running checks

With Node.js 24, run `node --test tests/lesson.mjs`. Tests use a local SQLite adapter and do not require Cloudflare credentials.

## Picture credits

1. [Basketball • Pexels 2834917](https://images.pexels.com/photos/2834917/pexels-photo-2834917.jpeg)
2. Street dancer • generated for this lesson
3. Chef • generated for this lesson
4. [Spacewalk • NASA S84-27017](https://images-assets.nasa.gov/image/s84-27017/s84-27017~medium.jpg)
