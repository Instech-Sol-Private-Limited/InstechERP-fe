// The story of the avatars. Every designation has a craft, chosen by the backend (craftOf in utils/avatars/rules.js).
// title: who they are in the story. tool: what they carry. power: what it does. says: what the avatar tells its owner.
export const CRAFTS = {
  code: { title: 'The Codesmith', for: 'Full stack developers, tech leads and interns', tool: 'the Bracket Staff', power: 'It turns coffee and logic into working software.', says: ['It works on my machine. Now let us make it work on theirs.', 'One small commit is better than one big promise.', 'I never copy code. I bring it home and raise it as my own.'] },
  front: { title: 'The Pixel Shaper', for: 'Frontend developers', tool: 'the Golden Cursor', power: 'It puts every button exactly where the eye expects it.', says: ['Two pixels to the left. No, my left.', 'I moved one box and the whole page moved with it. Power!', 'If nobody notices my work, it was perfect.'] },
  server: { title: 'The Engine Keeper', for: 'Backend developers', tool: 'the Data Tower', power: 'It remembers everything, and answers in milliseconds.', says: ['Nobody sees me. Everybody would notice if I stopped.', 'A good query is like a good joke: short and to the point.', 'All systems healthy. I checked twice.'] },
  mobile: { title: 'The Pocket Wizard', for: 'Mobile app developers', tool: 'the Giant Phone', power: 'It fits a whole office into one hand.', says: ['Yes, the phone is this big so nobody misses my app.', 'Tap, swipe, smile. That is the plan.', 'I test on small screens and dream on big ones.'] },
  site: { title: 'The Site Builder', for: 'WordPress, CMS and content people', tool: 'the Block Frame', power: 'It stacks simple blocks into sites that clients can run themselves.', says: ['Everything is a block if you are brave enough.', 'I update plugins before breakfast.', 'Header, content, footer. Life can be simple.'] },
  shop: { title: 'The Store Master', for: 'Shopify developers', tool: 'the Bottomless Bag', power: 'It turns visitors into happy customers.', says: ['Add to cart. My three favourite words.', 'My checkout is faster than your internet.', 'Somebody just bought socks because of me. You are welcome.'] },
  ai: { title: 'The Mind Maker', for: 'AI engineers', tool: 'the Thinking Orb', power: 'It learns a little every day, just like its owner.', says: ['My orb says you are 98% ready for today.', 'I taught it to answer. Now it asks for holidays.', 'Good data in, good magic out.'] },
  cloud: { title: 'The Sky Keeper', for: 'DevOps engineers', tool: 'the Storm Engine', power: 'It keeps every site up, also at three in the morning.', says: ['No releases on Friday evening. I have spoken.', 'The cloud is only somebody else\'s computer. I guard that one too.', 'Backups done. Sleep well.'] },
  test: { title: 'The Bug Hunter', for: 'QA engineers', tool: 'the All-Seeing Lens', power: 'It finds in a minute what hides for a month.', says: ['I clicked it 47 times. It broke on the 48th.', 'It is not a feature. I looked closely.', 'I break things so that clients cannot.'] },
  design: { title: 'The Experience Architect', for: 'UI/UX designers', tool: 'the Curve Pen', power: 'It draws the shortest way from a question to an answer.', says: ['White space is not empty. It is breathing.', 'Make the logo bigger? Let us talk about it.', 'If it needs a manual, I am not finished.'] },
  art: { title: 'The Colour Mage', for: 'Graphic designers', tool: 'the Grand Brush', power: 'It makes people stop scrolling.', says: ['final_final_v7 is really the final one. Probably.', 'I can see 14 kinds of green. This is the right one.', 'Give me a blank page and a little music.'] },
  words: { title: 'The Storyteller', for: 'Content and proposal writers', tool: 'the Great Quill', power: 'It finds the one sentence that makes a client say yes.', says: ['I cut ten words from this. You did not notice. Exactly.', 'A comma can save a deal.', 'Once upon a deadline, there was a draft.'] },
  search: { title: 'The Pathfinder', for: 'SEO and lead generation', tool: 'the Far-Seeing Scope', power: 'It spots the next client from page ten of the results.', says: ['Page one or nothing.', 'I see a new client on the horizon. Bring tea.', 'I did not get lost. I was doing research.'] },
  chart: { title: 'The Pattern Reader', for: 'Business analysts', tool: 'the Rising Bars', power: 'It hears what a client means, not only what they say.', says: ['Tell me why, and then tell me why again.', 'This chart goes up. I like this chart.', 'Every big problem is five small questions.'] },
  plan: { title: 'The Navigator', for: 'Project managers', tool: 'the Board of Three Columns', power: 'It moves everything from "to do" to "done", one card at a time.', says: ['Quick question. It really is quick this time.', 'I love the smell of a finished milestone.', 'We are on time. I just refreshed the board to be sure.'] },
  deal: { title: 'The Dealmaker', for: 'The business development team', tool: 'the Lucky Briefcase', power: 'It opens doors that have no handle.', says: ['Nobody says no to me. They say "not yet".', 'One more follow-up. I have a good feeling.', 'Every client started as a stranger with a problem.'] },
  people: { title: 'The People Guardian', for: 'HR', tool: 'the Heart of the House', power: 'It notices when somebody needs a kind word.', says: ['Have you taken a real lunch break? I am asking as a guardian.', 'Great teams are not found. They are looked after.', 'My door is open. My inbox too, sadly.'] },
  money: { title: 'The Keeper of Coins', for: 'Accounts', tool: 'the Honest Coin', power: 'It makes every rupee tell the truth.', says: ['Do you have a receipt for that?', 'The books balance. I may dance now.', 'I am not strict. I am precise.'] },
  command: { title: 'The Captain', for: 'The operations manager', tool: 'the Great Wheel', power: 'It keeps every department sailing in one direction.', says: ['Steady. We go where the team goes.', 'A calm captain makes a calm crew.', 'Problems are only waves with an owner.'] },
  office: { title: 'The Key Keeper', for: 'Office administration and support', tool: 'the Master Key', power: 'It opens everything, and knows where everything is.', says: ['Lost something? It is in the second drawer.', 'The office runs. That is not luck. That is me.', 'I know who finished the biscuits.'] },
  launch: { title: 'The Founder', for: 'The founder', tool: 'the First Rocket', power: 'It started everything, and it is still climbing.', says: ['It began with one laptop and a stubborn idea.', 'Dream big. Ship small. Repeat.', 'The best view is a team that does not need me today.'] },
};

// Every week the team faces one of them. The finished tasks of everybody take its power away.
export const RIVALS = [
  { id: 'bug', name: 'The Bug King', about: 'He hides in the last line you did not test.', says: 'You will never find all of my children!', beaten: 'Fixed, tested and closed. The crown has fallen off.' },
  { id: 'creep', name: 'Captain Scope Creep', about: 'He begins with "just one small thing" and never stops.', says: 'While you are at it, could you also add...', beaten: 'Every extra went into a proper change request. He has nothing left to add.' },
  { id: 'deadline', name: 'The Deadline Dragon', about: 'It sleeps for three weeks and wakes up on Friday.', says: 'Tick, tock. I can smell an unfinished task.', beaten: 'You delivered early. The clock has stopped ticking.' },
  { id: 'ghost', name: 'The Ghost Client', about: 'Loves the proposal, then disappears for nine days.', says: 'I will get back to you. Soon. Maybe.', beaten: 'You followed up kindly until the ghost answered.' },
  { id: 'spaghetti', name: 'Count Spaghetti Code', about: 'Nobody knows where he begins or where he ends.', says: 'Pull one string, my dear, and everything falls down!', beaten: 'Untangled, renamed and documented. Dinner is served.' },
  { id: 'meeting', name: 'The Endless Meeting', about: 'It could have been a message.', says: 'Let us go around the table one more time...', beaten: 'Three points, ten minutes, done. It has gone back to sleep.' },
  { id: 'legacy', name: 'Old Legacy', about: 'Written in another age. Nobody dares to touch it.', says: 'I still run on the old version. Try to move me.', beaten: 'Updated step by step, with a backup. It feels young again.' },
  { id: 'notify', name: 'The Ping Storm', about: 'It rings whenever you finally concentrate.', says: 'Ping! Did you see my last ping about the ping?', beaten: 'You finished one thing at a time. At last, silence.' },
];

// A tale for each month in five parts: one more opens with each suit. {title} and {tool} belong to the reader.
export const TALES = [
  { name: 'The Quiet Server Room', parts: ['On the first of the month all screens go dark. Only one small light still blinks. {title} takes {tool} and walks towards it.', 'The light belongs to an old server. "Somebody has switched off the good habits of this office", it whispers.', 'One by one they come back: a clean handover, a kind review, an answer before lunch. The first screens glow again.', 'In the last room waits the switch itself. It is heavy. {tool} is heavier.', 'Click. Every light in the building goes on. On the main screen is one line: "Welcome back. We missed you."'] },
  { name: 'The Map with No Roads', parts: ['A new client sends a map with a big red cross and not a single road. {title} smiles. That is what {tool} is for.', 'The first path ends at a wall called "nobody asked". So {title} asks. The wall becomes a door.', 'Behind the door runs a river of small changes. The team builds a bridge from what was really agreed.', 'Now the cross is close, and so is the date. Nobody runs. Everybody knows the way.', 'Under the red cross lies no gold. There is a message from the client: "When can we start the next one?"'] },
  { name: 'The Night of the Great Release', parts: ['Tomorrow the biggest release of the year goes live. {title} polishes {tool} and makes the first list.', 'Half of the list is done when a small bug laughs in the corner. It will not laugh for long.', 'Colleagues stay close: one tests, one writes, one brings tea. The list gets shorter than the queue for the tea.', 'Midnight. The button is green. All eyes turn to {title}.', 'It is live. No alarms, no smoke, only a thousand visitors who never notice how hard it was. That is the best applause.'] },
  { name: 'The Mountain of Small Things', parts: ['Overnight a mountain has grown in the office. It is made of small things nobody had time for. {title} puts {tool} on the ground and looks up.', 'The first stones are the easiest: one answer, one tidy file, one honest update.', 'From halfway up you can see who has been climbing on the other side. It is the whole team.', 'Near the top the wind says: "Leave the rest for later." {title} has heard that wind before.', 'The mountain is gone. In its place is a wide, quiet desk. Somebody has left a flower on it.'] },
  { name: 'The Clock That Ran Backwards', parts: ['Each morning the office clock shows a little less time than the day before. {title} is the first to notice.', 'It feeds on things that are started and not finished. {tool} closes the first one.', 'Finished work makes the clock hesitate. A finished week makes it stop.', 'Then the hands begin to turn the right way, slowly, like somebody who is learning.', 'The clock now gives time back. The team spends the first free hour together, and {title} chooses the music.'] },
  { name: 'The Lost Instruction Book', parts: ['Long ago somebody wrote down how everything works. The book is lost, and {title} decides to find it.', 'A new colleague asks a question. {title} explains it, and a page appears in the air.', 'With each skill that is learned and shared, another page flies in. {tool} keeps them in order.', 'Only the last page is missing. It is not in any drawer, and not in any chat.', 'It was blank all the time. It is for the next person, and {title} writes the first line: "Ask me. I will help."'] },
];

// "The" gets a small letter in the middle of a sentence.
const fill = (text, craft) => text.replace(/(^|[.!?:"] ?)?\{(title|tool)\}/g, (m, start, word) => (start === undefined ? craft[word].replace(/^The /, 'the ') : start + craft[word][0].toUpperCase() + craft[word].slice(1)));
export const craftOf = (id) => CRAFTS[id] || CRAFTS.office;
export const taleOf = (month, id) => {
  const tale = TALES[(Number(month.slice(5, 7)) - 1) % TALES.length];
  return { name: tale.name, parts: tale.parts.map((p) => fill(p, craftOf(id))) };
};

// What the avatar says, one line after the other: about its craft, and about how the month is going.
export function linesFor(me, suits, rival) {
  const craft = craftOf(me.craft);
  const { month, cut, quest, team } = me;
  const left = quest.count - quest.done;
  const next = cut[month.suit];
  const goal = { task: ['task', 'to finish'], lead: ['client answer', 'to get'], answer: ['request', 'to answer within a day'] }[quest.rule];
  return [
    craft.says[0],
    left > 0 ? `Only ${left} more ${goal[0]}${left === 1 ? '' : 's'} ${goal[1]}, and our goal of the week is done.` : 'Our goal of the week is done. I am proud of us.',
    next && next - month.total <= 15 ? `${next - month.total} more points and I can wear the ${suits[month.suit + 1].name} suit. I have already cleaned it.` : month.suit === 4 ? 'Look at this Mythic suit. Everybody on the floor is looking too.' : null,
    team.done >= team.count ? `We beat ${rival.name.replace(/^The /, 'the ')} this week. Did you see that face?` : `${rival.name} is still standing. ${team.count - team.done} more finished tasks from the team will change that.`,
    craft.says[1],
    craft.says[2],
    month.away > 0 ? 'You were away for a while. Good. Rested people do better work, and it cost us nothing.' : null,
  ].filter(Boolean);
}
