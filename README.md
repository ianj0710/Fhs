# Fitzalan 2035 • Sketch Lab

A teacher-led 25-minute Year 7 lesson about emerging uses of AI. The 18 slides explore how AI learns and when to trust it. Pupils train, test and improve a drawing classifier, discuss two school decisions, complete a gap-fill and assess their confidence. No external AI API or pupil accounts.

## Deploy with Cloudflare Workers Builds

Connect this repository to the existing Worker, production branch `main`. Use repository root, no build command, and `npx wrangler deploy` as the deploy command. Workers Builds supplies the connected Worker name. The configuration in public supports an existing build root of public. Use only one build root.

Wrangler runs the script at `public/_worker.js`, serves assets from public, and requests automatic provisioning of the D1 binding `DB`. The first room creates the tables. If an existing database must be used, set its database_id on the DB entry in the active Wrangler configuration before deploying. Do not commit API keys.

Check /class-api for a connection status, then choose Start as teacher and Try pupil view. The pupil link is https://ai.sjclearn.com/?join.

## Classroom operation

Anyone with the homepage link can currently start a separate room without a password. Keep the teacher tab open. Its room control key stays in the tab's session storage. Pupil screens poll every 1.6 seconds. Use the green button to release each task. Opening Notes shows them on the teacher screen, including any mirrored projector. Plenary reveals are synchronised to pupil screens. Leave time to submit before changing slides. Keep each pupil in one tab. Each can send up to 30 training sketches per round, including multiple examples in a single category. Their latest test sketch is scored against both training sets. The scores use the same test set, even if accuracy falls. Joined counts sessions, including anyone who has left.

The code allows anyone with it to join. Use anonymous, non-personal sketches only. Drawing submissions may appear in the gallery and in model matches. Gallery visibility does not remove training data. End lesson deletes the room and its entries. Abandoned rooms become inaccessible after two hours and are cleared on the next successful room creation. No scheduled deletion job is included.

## Running checks

With Node.js 24, run `node --test tests/*.mjs`. Tests use a local SQLite adapter and do not require Cloudflare credentials.

## Archived picture quiz credits

1. [Basketball • Pexels 2834917](https://images.pexels.com/photos/2834917/pexels-photo-2834917.jpeg)
2. Street dancer • generated for this lesson
3. Chef • generated for this lesson
4. [Spacewalk • NASA S84-27017](https://images-assets.nasa.gov/image/s84-27017/s84-27017~medium.jpg)

## Deployment check

Open `/class-api` on the deployed domain. GET performs a read-only database check. A JSON status confirming the connection means the Worker reached D1. A JSON binding error means the Worker is running and needs the DB binding. A 404 or HTML page means the API route did not reach this Worker.

Pages uses advanced mode via `public/_worker.js`. A static-only Workers upload will not run the classroom API. For Workers, use a Worker script entry point of `public/_worker.js` with the static assets directory `public`, asset binding `ASSETS`, and a D1 binding `DB`. Keep `.assetsignore` so the script itself is not served as an asset.
