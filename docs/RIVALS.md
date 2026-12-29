# Men who come back
Kill a man in a way he will not forget and he is not done with you. He comes back into the same fight or a later one with that death on him: his head in his hand, his own arm for a club, the fire still burning. He remembers which blows hurt him. He can be spared, and then he owes you.

`src/sim/rivals/` is the game, `src/render/rivals/` the bodies, `src/ui/rivals.ts` the words on the screen. A level asks for them with `rivals: { first, back, most }`. `node tools/rivals/play.ts [level] [seeds] [secs] [both|expert|novice]` prints the story of a played fight. `node tools/rivals/film.mjs --cut head --act lantern --at 0.3,1` photographs one man doing one thing; add `--kind brute`, or `--kind hound --level avarice`.

## Where it comes from
Bertran de Born "by the hair held the head dissevered, hung from the hand in fashion of a lantern" (Inf. 28.121). In that same ditch the wounds close and are opened again each time round (28.37). The heretics see what is far off and nothing that is near (10.100). Those three are the whole design. All poem lines are checked by `tests/rivals.test.ts`; names, epithets and everything they say are ours.

## Where they come
The slaughter arena, as often as they like. In the story, Avarice, Violence and Cocytus, with `NOW_AND_THEN`: about one in two minutes, and none while Dante is being let off lightly after dying, or while anyone bigger than a man is up against him. `node tools/rivals/story.ts avarice 3` plays a level with and without them. The Gate is left alone, as the first level.

## The rules
| What | How it plays |
|---|---|
| **The wound becomes the weapon** | *Head*: he swings it on its hair in two red circles, makes it scream, and sees behind him; a strong blow sends it rolling and he gropes for it, blind and open, while your blows knock it further off. *Arm*: a club, thrown and called back. *Leg*: he comes in leaps, and stoops from above. *Cut in two*: level cuts pass through the gap, and his upper half flies at you. |
| **What killed him stays on him** | Fire burns until water or ice puts it out, and that breaks him. Ice, water, earth and wind each change his body and add a blow. |
| **He sees what is far** | He names up to two blows that hurt him most at earlier meetings, and turns each three times with an answer. |
| **He does not see what is near** | After that, a blow he has never had from you undoes him. Changing how you fight is the counter. |
| **A finisher works once** | If he died of one, he breaks the next. |
| **Mercy is a debt** | Let him go and he stands between you and one death, then he is quit. |
| **It ends** | The fourth death is the last (28.107). |
| **Killing you counts** | Whoever kills Dante has a name after it, and wears a strip of his cloak. |

He comes down between seven and nine paces off and the crowd is thrown out of the way between you. If a wall or a cart keeps him from you for five seconds, he leaps it.

The first of the fiends is always a clean beheading. After that no two abroad at once are alike.

## Giants, hounds and archers
Each one that falls to him is remembered, one of a kind at a time, and comes only in levels where his kind lives. Everyone's first blow is the thing only he does (`own` in `forms.ts`).

| Body | Wound | How it plays |
|---|---|---|
| **Giant** | Head | He bowls it along the ground at you (red) and is blind until he has found it. It knocks down any of the crowd in its way. |
| | Arm | He swings it in two strokes that reach nearly four metres. |
| | Closed | He stamps, and everyone within about five metres goes down. |
| **Hound** | Head | It sends its head at you. Parry it, block it or step aside, and the body cannot see. |
| | Leg | It never stands still, and leaps from where it lands. |
| | Closed | A howl that staggers. |
| **Archer** | Arm | He draws with his teeth (12.77) and looses three abreast. |
| | Closed | Three, one after another; once one has struck you he holds the rest. If his own arrow killed him, he catches the first you send back. |

All three move in ways of their own: `tools/assets/rivals.py` draws the giant's and the archer's clips (`sh tools/assets/rivals.sh` makes both files), and `blow` in `src/render/rivals/index.ts` poses the hound. Fiends still borrow the nearest clips.

An archer who is crowded, or kept from a clear shot, leaps away. He lets a comrade's blow go first, as every archer does, and in a story level he does not come while another archer is awake. Hounds have dogs' names and do not speak. The body is part of the record and never changes, so it is not a rank. The marks of fire, ice, water, earth and wind work on all of them.

## Compared with Shadow of War
Theirs is wide: hundreds of captains with ranks, feuds and forts. Ours is deep and quick: the change is in how he fights rather than a trait on a card, it is made by the exact blow you struck, and it is back inside half a minute. We have nothing like their scale, and no allies you command.

## How it differs from the Warner patents
This is an engineer's reading, not legal advice. US 10,926,179, US 11,660,540 and US 12,201,908 run to about 2036; US 2025/0108303 is pending. Each independent claim we read turns on what happens with one character changing the parameters of a *second* one, and '908 on a ranked order of them.

So this is kept as a rule, and tested: **a man's record is changed only by what he and Dante did to each other.** No ranks, promotion, vacancies, forts, kin who avenge, or sharing between players. Do not add them. Geri del Bello's feud (Inf. 29) was left out for this reason.

Real doubts, for a lawyer before anything commercial:
- The claims are broad, and the pending one may still change.
- The crowd's fear in `src/sim/horde/` (a death frightens those near it) does let one character's death change others. Frightened crowds are older than 2015, but the words of a claim could be read onto it.
- The arrival of one of these men throws common enemies down. That is a blow, not a change to who they are, but it is worth showing.

## Weak points
- Scourgers, embers and cherubs do not come back.
- A hound is not seen to lose its head or leg when it falls: ordinary hounds cannot be cut through. The words say you cut its throat, or lamed it.
- Their blows borrow the nearest clips. The weapon and pose are theirs, the footwork is not.
- Nobody has listened to their voices (`src/audio/sfx/rivals.ts`): they were set by measurement. A man who comes back still has the voice of any other.
- The arena with its whole horde draws about 2.4 M triangles, twice the budget. One of these men is 20 k of them.

