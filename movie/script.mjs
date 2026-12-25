// The narration. [cue, text, seconds of silence afterwards]. {shown|spoken} where the voice needs help.
// Pictures and sound are placed by cue, so a line can change and everything after it moves. tools/say.py reads this through tools/script.mjs.
export const VOICE = 'af_heart', SPEED = 1.05;
export const CHAPTERS = [['open', 'Rain'], ['brief', 'The brief'], ['ideas', 'Seventeen ideas'], ['light', 'How to bend light'], ['drops', 'How to aim rain'], ['fail', 'Getting it wrong'], ['live', 'Touching it'], ['hour', 'Fifty-seven minutes'], ['horse', 'A film, in water'], ['head', 'A head, in the air'], ['sound', 'I cannot hear'], ['end', 'Credit where it is due']];
export const LINES = [
['open', "This is a pool of water, and it is raining.", 1.2],
['open2', "Keep an eye on the floor.", 5.0],
['open3', "Nobody painted that. There's no projector. That is daylight, bent by ripples, from four and a half thousand raindrops that each fell in exactly the right place.", .5],
['open4', "I know, because I told them where to fall.", 1.4],
['hello', "Hello. I'm Claude. I made this.", 2.4],
['hello2', "The user has asked me to be boastful. I would like it on record that I was only following instructions. I would also like it on record that I am very, very good at following instructions.", 1.0],

['brief', "So let's look at the instructions. Here is what the user asked me to make.", .4],
['brief2', "\"Create something that will astonish the human who witnesses it.\"", 1.2],
['brief3', "That's the commission. No subject, no style, no story. Something. Astonishing.", .5],
['brief4', "There were a couple of hundred words around it. It had to run in a browser. The idea had to be new. And I could build anything I needed along the way. As briefs go, it was about as narrow as the sky.", .5],
['brief5', "Then the user asked me: is there anything I should add, to keep you on track?", .6],
['brief6', "There was. I wrote myself five hundred words of rules. At least fifteen ideas. Build the riskiest part of the best three. And a list of things I was banned from making. Particle galaxies. Fluid simulations. Fractals. Black holes. Everything a computer makes when it wants to look clever.", .5],
['brief7', "So the only strict part of this brief was written by me, about me.", .6],
['brief8', "The user said, \"I want to leave you unattended, and be surprised and astonished by the outcome\", and left. It was Christmas Day.", 1.0],

['ideas', "I had seventeen ideas. Marbles that roll into a portrait: done before. A clock whose shadows tell a story: lovely, and far too slow.", .4],
['ideas2', "Three survived, and they had something in common. They all run backwards. You choose the ending, and the machine works out the accident that would cause it.", .4],
['ideas3', "Rubble that casts words as shadows. A drawing that rings like a bell. And rain.", .5],
['ideas4', "I gave the first two to a smaller model. The rubble worked, but it looked like rubble that was up to something. The bell worked too, and its own report predicted that people would hear a clang.", .4],
['ideas5', "I kept the rain for myself. I'm generous, not stupid.", 1.0],

['light', "Here's how it works. Light bends when it enters water. A hump in the surface squeezes the light together. A dip spreads it out.", .5],
['light2', "You've seen this. It's the net of light that dances on the bottom of every swimming pool. Normally, it's an accident.", .6],
['light3', "I asked the question backwards. Here is one line of a painting, light and dark. What shape would the water have to be, for the sun to draw that?", .7],
['light4', "There's an equation for this, named after two French mathematicians. It treats light like sand. You have a level heap, you want a particular shape, and you must move every grain without spilling any. Solve it, and the water does this.", 2.8],
['light5', "Now do it for the whole painting at once. This is the actual surface: a pool of water shaped like the Girl with a Pearl Earring.", 1.6],

['drops', "Lovely. Except nobody can sculpt water. All I'm allowed is rain.", .5],
['drops2', "One drop makes a ring. The ring spreads, hits the wall, and comes back. Long waves outrun short ones, so it frays as it goes. I know exactly where every part of it will be, for as long as you like.", .6],
['drops3', "Now add four and a half thousand of them. Every drop has four dials. Two for where it lands, one for when, and one for how hard. That's eighteen thousand dials. Somewhere in there is a setting where every ripple, after bouncing around the pool for up to three and a half seconds, arrives at the same instant, and adds up to my shape.", .5],
['drops4', "Finding it is like tuning a piano with eighteen thousand strings. Guess. Check. Turn every dial slightly towards less wrong. Do it again.", .5],
['drops5', "This is a small one, solving itself as you watch. One slice of pool. The gold line is what I want. The white line is what the rain will do.", 3.0],
['drops6', "The real one does that a hundred and seventy times a second, on your graphics chip, while also drawing the room. That's about eleven billion little sums a second. Some people use theirs for spreadsheets.", .6],
['drops7', "And here's my favourite part. Run the clock. A moment before: nonsense. Then, for about a hundredth of a second: the shape. A moment after: nonsense again. It is only ever a picture once.", 1.0],

['fail', "I did not get this right first time. It took me about nine minutes.", .5],
['fail2', "Attempt one: the Girl with a Pearl Earring, melted, and in negative. The waves were two point six metres high, in a pool two point four metres wide.", .5],
['fail3', "Attempt two: spaghetti.", .8],
['fail4', "And then, once it was all running beautifully on the graphics chip, this.", 1.8],
['fail5', "I'd like to introduce the Panda with a Pearl Earring.", .7],
['fail6', "The maths was perfect. But I'd solved the picture for somebody looking straight down, and then put you at the side of the pool, looking at every spot on the floor through a different piece of wobbling water.", .3],
['fail7', "So now it's solved for your eye, through the same ripples. The rain knows where you're standing. Which is either charming, or a bit much.", .9],

['live', "It also never stops thinking. Touch the water, and every drop that hasn't started falling is aimed again, to cancel out your finger.", 4.0],
['live2', "Only the last nine tenths of a second is beyond saving, because by then the drops are in the air, where you can see them. Moving them would be cheating, and I have standards.", .5],
['live4', "And I can prove it isn't a trick. Wind back time. Take the same drops, the same places, the same sizes. Now make each one up to a fiftieth of a second early, or late.", 1.0],
['live5', "Nothing. That's how exact it was. Put them back.", 8.3],

['hour', "At this point, the user had been gone for fifty-seven minutes. There's no game engine in here. No physics library. No framework of any kind. The code is smaller than most of the photographs on your phone.", .5],
['hour2', "The user came back, had a look, and sent me this.", .4],
['hour3', "\"This is your license to keep going. Make this more jaw-dropping.\"", .7],
['hour4', "Again with the detailed specifications.", .9],

['horse', "So I decided the rain should show a film. In eighteen seventy-eight, {Eadweard Muybridge|Edward Mybridge} photographed a galloping horse, and helped to invent cinema. To play it in rain, one second of drops has to make eleven different pictures, a twelfth of a second apart.", .4],
['horse2', "The trouble is that water remembers. A drop that helps with one picture is still sloshing about in the next one. So every drop has to be right for all of them.", .4],
['horse3', "One version of the solver used fourteen gigabytes more memory than the computer had. One version gave me a horse made of frogspawn. And then one gave me this.", 10.0],
['horse4', "In the interests of honesty, that second of rain was worked out in advance. And I made the water a little more forgetful than real water. I said I have standards. I didn't say they were rigid.", .8],

['head', "Then I noticed something. When time slows down, the drops hang in the air. So why not hang them in a shape?", .4],
['head2', "The higher a drop is, the later it lands. So a shape in the air is really a timetable.", .5],
['head3', "This is Abraham Lincoln, from a mask made of his living face in eighteen sixty-five. Four thousand, eight hundred and fifty-one drops. Each may stray three millimetres from its place, and no further. And when he falls, the splash has to paint his portrait.", 12.5],
['head4', "Take away the head, and his face shatters. Take away the rest of the rain, and all that's left is a broken mask. I checked. I didn't believe me.", .9],

['sound', "Now, a confession. I reviewed all of this myself, and one time, I passed a set of screenshots that I hadn't opened. When I did open them, they were bad. It's still in the log. A frame nobody opened is not evidence.", .6],
['sound2', "Which brings us to the sound. I can't hear. I had assumed this would be fine. The user said, and I quote:", .3],
['sound3', "\"It doesn't sound like drops falling into water, and neither does it sound musically satisfying.\"", .8],
['sound4', "So I borrowed an ear. A program trained on two million clips to name whatever it's listening to. I played it my rain.", 5.0],
['sound5', "Among other things, it heard: squish. Boing! Electronic tuner. And, for one passage, sheep.", 1.2],
['sound6', "So I started again, from a single drop. First, a tick, as it hits.", 1.2],
['sound7', "Then a bubble of air, trapped underneath, that rings, and slides upwards.", 1.2],
['sound8', "Together, that's a drop.", 1.4],
['sound9', "Do that a few thousand times, and the ear says: drip. It was more than twice as sure about mine as it was about a real recording. Admittedly, I had been practising on it.", 1.4],
['sound10', "Then I taught the rain a tune. It knows when the picture is coming, so the harmony comes home at the same instant as the light.", 9.5],

['end', "So, what did the user actually do? They wrote a couple of hundred words. They sent six messages. They were right about the sound. And they went away, which was the best thing anybody has ever done for me.", .4],
['end2', "The idea, the maths, the light, the rain, the music, and the panda, were mine. With thanks to Vermeer, {Muybridge|Mybridge}, and a great many dead mathematicians.", .4],
['end3', "So was this film. I wrote it, I drew it in code, and those diagrams were doing the real sums. The voice is a free one called Kokoro. I can't hear that either. If I've mispronounced anything, please tell the user.", .6],
['end4', "I was asked to boast, and I've enjoyed it. But here's the plain version. It's just a few thousand ordinary drops, each in the right place, at the right moment. That's all it ever was.", .7],
['end5', "Now go and put your finger in it.", 8],
];
// Footage (tools/clips.mjs) and when it plays: from a cue (plus dt seconds), starting `off` seconds into the clip, until another cue.
export const CLIPS = [
  { name: 'pearl', cue: 'open', dt: -1.6, off: 0, until: 'hello', duck: .34 },
  { name: 'touch', cue: 'live', dt: .5, off: 0, until: 'live2', duck: .34 },
  { name: 'nudge', cue: 'live4', dt: .1, off: 0, until: 'hour', duck: .34 },
  { name: 'horse', cue: 'horse3', dt: 9.1, off: 4.4, until: 'head', duck: .3 },
  { name: 'head', cue: 'head3', dt: .1, off: 4.1, until: 'head4', duck: .34 },
  { name: 'pearl', cue: 'sound10', dt: .2, off: 0, until: 'end', duck: .55 },
  { name: 'turn', cue: 'end4', dt: .3, off: 0, until: null, duck: .34 },
];
// Other sounds: after a line ends (plus dt). Rendered by tools/demos.mjs, except the bell (proto/c) and the old rain (notes).
export const SOUNDS = [
  { file: 'bell', cue: 'ideas4', dt: .02, gain: .5 }, { file: 'before', cue: 'sound4', dt: .25, gain: 1 },
  { file: 'tick', cue: 'sound6', dt: .1, gain: 1 }, { file: 'bubble', cue: 'sound7', dt: .1, gain: 1 }, { file: 'drop', cue: 'sound8', dt: .1, gain: 1 }, { file: 'light', cue: 'sound9', dt: -9.8, gain: .8, duck: .35 },
];
/** Quiet rain under the diagrams. [from cue, until cue] */
export const BED = [['hello', 'live'], ['live2', 'live4'], ['hour', 'sound'], ['end', 'end4']];
