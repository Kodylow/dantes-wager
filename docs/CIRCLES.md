# Twelve places, not one
Kody, 17:46 on 29 December: "you can do so much more and better with customizing all the different circles of hell and the different enemy types", and "everything you're doing is really 2d not 3d".

## What is wrong today
- Nearly everyone Dante fights is one of four bodies: a shade with a blade, a giant, an archer, a hound. Five shades were designed for five circles, and in all twelve levels two men wear one.
- The levels climb and fall a long way, but the fights in them happen on flat floors.

## The rules for every circle
1. **Its own foes.** Two or three that are met nowhere else. Each does what its sin did, or what its punishment does to it, and each has one answer that works better than cutting.
2. **Three storeys.** Every large fight has a floor, a place above it and a drop below it, and something in it that throws a man upward.
3. **Somebody owns the air.** Where the poem gives a flier, it is fought in the air.
4. **The place kills.** One thing in each circle that a man can be thrown into or finished on.
5. **No borrowed bodies in the last pass.** Until its own body is made, a foe must be told apart by how it moves, at twenty metres, in silhouette.

## The circles
What is in quotation marks is the poem. How a foe fights is ours, everywhere.

| Circle | Its own foes | Height | The place kills |
|---|---|---|---|
| **Dark Wood** (1-2) | **Leopard, lion, she-wolf**, as now, and her lean pack: "with all hungerings / Seemed to be laden in her meagreness" (1.49-50). | The canopy. The leopard hunts from branch to branch and drops. | A splintered branch |
| **Gate** (3) | **The Stung**, who "were stung exceedingly / By gadflies and by hornets" (3.65-66): they run with the banner and never stop. Cut one and his hornets go to whoever is nearest. **The Neutral**, angels who "were for self" (3.39): they look on from above, then join whoever is winning. | The Gate, the masts of the banners, and the cliff over Acheron. | The banner's pole; Charon's oar (3.111) |
| **Limbo** (4) | Nobody. | The purest climb in the game. | Nothing |
| **Lust** (5) | **The Carried**, flung about by the wind, who dive on him. **The Clasped**, "those two, who go together" (5.74): they whirl as one and heal each other until they are parted. **The Hurler**, a giant too heavy for the wind, who throws the others. | The storm itself lifts Dante and everyone else. | The storm: throw a man up and it takes him |
| **Gluttony** (6) | **The Curs**: "Howl the rain maketh them like unto dogs" (6.19); they run on all fours and come up out of the mire. **The Gorged**, who eats the fallen, swells, and bursts over whoever stands near. | Rafters, lofts and the aqueduct, with the hail driving him under roofs. | The mire; the oven's mouth |
| **Avarice** (7) | **The Roller**, behind a weight he pushes "by main force of chest" (7.27): go over the top, or send it back. **The Squanderer**, who throws all he has and grows quicker as he empties. | The bowl as a machine: cut a rope and one floor falls while another rises. | The weights |
| **Styx** (7-8) | **The Tearers**, "Tearing each other piecemeal with their teeth" (7.114): they fight each other as gladly as him. **The Sullen**, who only "make this water bubble" (7.119) until a hand has his ankle. **The Furies** (9.38), from the wall. | Leaning masts, wrecks that list, iron towers. | The marsh; a broken mast |
| **Heresy** (9-10) | **The Entombed**, who climbs out of the fire again as long as his lid is open. Shut it on him. **The Far-seer**: he sees the things "that distant are" and nothing near (10.100-104), so nothing thrown can hit him, and he can't see a man at arm's length. | The fire of a tomb throws up its lid, and whoever stands on it. | The tomb's lid |
| **Violence** (12-17) | **The Boiled**, sunk as deep as his crime, "up to the eyebrows" for tyrants (12.103). **The Centaurs**, "in file" (12.56): leap onto their backs. **The Harpies**, "Broad wings have they" (13.13), over the cliffs and never in the wood. | The landslide, the brink, and the ride down into the abyss. | The river of blood; a loosened boulder |
| **Malebolge** (18-30) | **Scourgers** (18.35). **The Claws**, who fly after a man and grapple "right above the moat" (22.138). **The Leaden**, gilded outside and "so heavy" within (23.65): break the cloak. **The Thief**, who takes his shape and his weapon (25). **The Cloven**, whose "wounds are closed again" (28.41). **The Ash**, who burns down and stands up (24.100-105). | Three storeys everywhere: bridge, dike, ditch. | The pitch; a font in the rock |
| **Cocytus** (31-34) | **The Rams**, two men frozen breast to breast who "butted together" (32.51). **The Ruled**, whose body "by a demon / Is taken from him" (33.130-131): it moves as no man's joints can, and climbs. **The Locked**, heads in the floor. | Giants climbed as towers; a fight on the ice, through it, and below it. | The ice; a hanging icicle |
| **Dis** (34) | Nobody. | Lucifer. | Nothing |

**Care.** No fighting and no killing among the thorn trees of Violence, which are the suicides. Nothing here makes sport of Francesca: the Clasped are nameless, and she and Paolo are never fought.

## How it is built
- `src/sim/breeds/`: how each circle's foes move and what opens them. A foe names its breed in the level: `breed: 'carried'`. Everyone stays an ordinary entry in `sim.enemies`, so every blow, throw, finisher and power works on all of them.
- The Harpies (`harpy.ts`, `levels/violence/brink.ts`) are fought at the edge of the abyss, never in the wood. A white rake can be turned. A red snatch takes him by the shoulders and out to a nest: three cuts and she can't hold him; then he steers her, drives her down on whoever stands below, or lets go. Missed, she crashes and lies open; and whoever rakes at him out on a nest comes down there too. No checkpoint is taken on their rocks (`astray`). She has no arms, so on the ground she does not strike. Her carrying him is the first taste of gliding, which Geryon then gives.
- What a blow does, launching, and fighting in the air belong to the combat thread (`src/sim/combat/sky.ts`). Bodies belong to the tools thread. Jumping and climbing belong to the movement thread.

## How far he goes
From the movement thread, 18:01 on 29 December. The critical path must be playable with today's numbers until the new moves have landed.
- **Today:** a jump lifts his feet 1.3 m; a sprint leap crosses 6.5 m; he pulls himself on to 2.6 m (3.5 m with a jump), and in the air catches a lip 2.3 m above his feet. A fall of 6.5 m hurts; 14 m kills.
- **Coming:** a second leap in the air (a lip at 5 m, a gap of 9 m); a run along a wall over 2.6 m high for about 6 m, with a leap to the one opposite; a run up to a lip at 4.5 m; springs of 2 m on climbing walls.
- **So build:** ledges at 3 to 4.5 m, facing walls 4 to 6 m apart, gaps with a wall beside them. A fence that must hold him in is 5.5 m or more, or has no top to stand on.

## Order
Lust first, to the bar. Then those whose foes share the most with it: Malebolge's Claws and Violence's Harpies fly as the Carried do; then Heresy, Avarice, Styx, Gluttony, Cocytus, the Gate and the wood.

## The foes that are built, and how to place them
All are `kind: 'umbra'` with a `breed`, except where it says otherwise. Bodies come with the level's `CAST` in `src/render/assets/index.ts`.

| Breed | Circle | What Dante must find out | What the place must have |
|---|---|---|---|
| `gorged` (`kind: 'brute'`) | Gluttony | He eats the dead and swells. Full, he bursts over all who are near, his own side too. | Two or three common foes near him, to be his meal. |
| `cur` | Gluttony | They lie under the mire until Dante is near; `dormant` ones rise with their group. | Mire, and three or four of them. |
| `tearer` | Styx | Two tear at each other until he comes between them. | An even number, no more than 3 m apart. |
| `ram` | Cocytus | Backs of ice. A strong blow between them, fire or a wall parts them. | Two in one group, 12 m of floor. |
| `leaden` | Malebolge, sixth ditch | No blade goes through the lead. A strong blow while he swings it, or from behind, throws him down; there he breaks. He crushes whoever he falls on. | 8 m of level floor. One at a time, or two, with common foes before them. |
| `cloven` | Malebolge, ninth ditch | Let alone, he goes his round and his wounds close. Cut on the way, or by a blow straight down, they stay open. | Room for a round of 6 m. Two or three. |
| `stung` | The Gate, the vestibule | He runs past and lashes out. Cut, his hornets leave him and go for whoever is nearest. | 14 m of open floor, three or four, and others for the hornets to find. |
| `sullen` | Styx, any mire | Under the mire, and only bubbles show. Where Dante stands still a hand comes up and shuts on his ankle: his feet are held, his arms are not. A roll, or a blow at the hand, hauls its man out to the waist, and there he can be killed. Left alone it pulls once and lets go. One hand at a time. | Mire with a level floor, two to four within 8 m of where he stops or fights. Never the last thing a barrier waits for. |
| `ruled` | Cocytus, any hall with something to climb | A dead man worn by a devil. He goes up what stands near, hangs there with his head turned round, and falls on Dante. Whatever reaches him up there brings him down. Killed, he drops like a cut puppet and is pulled up again once, unless he is struck while he lies. | Stone or ice 4.5 m high or more with a level foot, 2.5 to 10 m from where he fights; two or three such, 4 m apart. One or two of them. |
| `locked` | Cocytus, anywhere on the ice | A head in the floor that goes nowhere. Its teeth are heard, and then it bites whoever is within a stride. A strong blow, or a leap that ends on it, dazes it. It does not ask whose foot it is: a demon thrown down beside one is held there. Killed, he is out of the ice. | A level floor of ice, in fives or more about a fight, 2 m apart, and a clear way between them. Give them a group of their own: no barrier waits for them. |
| `thief` | Malebolge, seventh ditch | A serpent. Light blows slide on it. If it bites, a smoke joins them and it stands up in Dante's shape with the blood he lost, and strikes as he last struck; cut down in time, it falls back into the serpent and gives the blood back. Killed as a serpent it does the same once more. | 10 m of level floor. One to three; only one wears his shape at a time. It wants `thief` and `serpent` in `CAST`. |
| `neutral` | The Gate, over the vestibule | Angels who hang over a fight and do nothing until it is plain who is winning. Then they strike down his enemies: Dante's, if he has just killed; Dante, if he has just bled. They go when nobody is left to side with, and hold no barrier shut. | Open air 8 m high over a fight, never alone, two at most. Put them in the group they watch. It wants `wings` in `CAST`. |

To see any of them at work before a level has them: `bash tools/card/run.sh NAME node tools/card/foe.mjs OUT tools/card/looks/stung.mjs`. One look takes a minute and costs under a cent.
