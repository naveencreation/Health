(function (P) {
  function ex(id, name, type, eq, prim, sec, level, compound, met, aliases, steps, cues) {
    return {
      id: id,
      slug: id,
      name: name,
      exerciseType: type,
      equipment: eq,
      primaryMuscle: prim,
      secondaryMuscles: sec,
      level: level,
      isCompound: compound,
      defaultRestSec: compound ? 120 : 90,
      met: met,
      aliases: aliases || [],
      steps: steps,
      cues: cues,
    };
  }

  P.EXERCISES = [
    ex('bench-press', 'Bench Press', 'weight_reps', 'Barbell', 'Chest', ['Triceps', 'Shoulders'], 'Intermediate', true, 5.5, ['barbell bench', 'flat bench', 'chest press'],
      [
        'Lie flat on the bench with your eyes under the bar and feet planted firmly on the floor.',
        'Grip the bar slightly wider than shoulder width and pull your shoulder blades down and together.',
        'Unrack the bar over your upper chest, then lower it under control until it lightly touches your mid-chest.',
        'Press the bar back up in a slight arc toward your shoulders until your elbows lock out.'
      ],
      ['Keep your wrists stacked over your forearms.', 'Maintain a natural, stable lower-back arch without lifting your hips.']
    ),
    ex('incline-dumbbell-press', 'Incline Dumbbell Press', 'weight_reps', 'Dumbbell', 'Chest', ['Shoulders', 'Triceps'], 'Beginner', true, 5.0, ['inc db press', 'incline press'],
      [
        'Set an adjustable bench to 30 degrees and sit back with a dumbbell resting on each thigh.',
        'Kick the weights up to shoulder height with palms facing forward and elbows angled at roughly 45 degrees.',
        'Lower the dumbbells slowly until your upper arms are parallel to the floor and your chest feels a stretch.',
        'Drive both weights back up to meet softly over your upper chest.'
      ],
      ['Avoid flaring your elbows straight out to 90 degrees.', 'Keep both feet anchored flat on the floor.']
    ),
    ex('dumbbell-bench-press', 'Dumbbell Bench Press', 'weight_reps', 'Dumbbell', 'Chest', ['Triceps', 'Shoulders'], 'Beginner', true, 5.0, ['db bench', 'flat db press'],
      [
        'Sit on a flat bench with dumbbells on your knees, then lie back smoothly while bringing the weights over your chest.',
        'Set your shoulder blades back into the pad and hold the dumbbells at chest level.',
        'Lower the dumbbells steadily until they reach just beside your outer chest.',
        'Press up smoothly without clanging the weights together at the top.'
      ],
      ['Lower for two full seconds for better control.', 'Keep your forearms vertical at the bottom.']
    ),
    ex('cable-fly', 'Cable Fly', 'weight_reps', 'Cable', 'Chest', ['Shoulders'], 'Beginner', false, 3.8, ['cable crossover', 'chest fly'],
      [
        'Set both pulleys to chest height, grab a handle in each hand, and step forward into a staggered stance.',
        'Start with your arms wide and a soft bend in your elbows.',
        'Sweep your hands forward in a wide hug until your knuckles nearly meet in front of your sternum.',
        'Open your arms back slowly until you feel a controlled stretch across the chest.'
      ],
      ['Keep the elbow bend fixed throughout the whole rep.', 'Let your chest do the work rather than shrugging your shoulders.']
    ),
    ex('push-up', 'Push-up', 'bodyweight_reps', 'Bodyweight', 'Chest', ['Triceps', 'Core'], 'Beginner', true, 4.8, ['pushup', 'press up'],
      [
        'Place your hands slightly wider than shoulders on the floor and step back into a straight plank.',
        'Brace your core and glutes so your body forms one straight line from head to heels.',
        'Bend your elbows at a 45-degree angle to lower your chest close to the floor.',
        'Push through the floor to return to full arm extension.'
      ],
      ['Do not let your hips sag toward the ground.', 'Look slightly ahead of your fingertips rather than straight down.']
    ),
    ex('overhead-press', 'Overhead Press', 'weight_reps', 'Barbell', 'Shoulders', ['Triceps'], 'Intermediate', true, 5.5, ['ohp', 'military press', 'shoulder press'],
      [
        'Stand with feet hip-width apart and grip the bar just outside your shoulders.',
        'Rest the bar across your upper chest with elbows slightly in front of the bar.',
        'Brace your abs and glutes, tuck your chin slightly, and press the bar straight overhead.',
        'Once the bar passes your forehead, shift your head slightly forward and lock out overhead, then reverse.'
      ],
      ['Squeeze your glutes to keep your lower back from overarching.', 'Keep the bar path close to your face.']
    ),
    ex('lateral-raise', 'Lateral Raise', 'weight_reps', 'Dumbbell', 'Shoulders', ['Upper Back'], 'Beginner', false, 3.8, ['side raise', 'db lateral'],
      [
        'Stand tall holding a light dumbbell in each hand at your sides with a gentle elbow bend.',
        'Raise both arms out to the sides until your hands reach shoulder height.',
        'Pause briefly at the top with your palms facing the floor.',
        'Lower the weights slowly back toward your hips without swinging your torso.'
      ],
      ['Lead with your elbows rather than your wrists.', 'Keep your traps relaxed away from your ears.']
    ),
    ex('face-pull', 'Face Pull', 'weight_reps', 'Cable', 'Upper Back', ['Rear Delts', 'Shoulders'], 'Beginner', false, 3.8, ['rope face pull', 'rear delt pull'],
      [
        'Attach a rope to a cable set at upper-chest height and step back until the cable is taut.',
        'Hold the rope ends with thumbs pointing back toward you.',
        'Pull the center of the rope toward your forehead while separating your hands and rotating your forearms back.',
        'Return the rope smoothly to full arm extension.'
      ],
      ['Keep your ribs down and avoid leaning way back.', 'Focus on squeezing between your shoulder blades.']
    ),
    ex('deadlift', 'Deadlift', 'weight_reps', 'Barbell', 'Posterior Chain', ['Back', 'Grip'], 'Advanced', true, 6.0, ['conventional deadlift', 'bb deadlift'],
      [
        'Stand with your midfoot directly under the barbell and feet about hip-width apart.',
        'Hinge at the hips and bend your knees until your shins touch the bar, gripping just outside your legs.',
        'Lift your chest, tighten your lats, and take the slack out of the bar before pulling.',
        'Push the floor away with your legs and drive your hips forward to stand tall, then hinge back down with control.'
      ],
      ['Keep the bar dragging close along your shins and thighs.', 'Never round your lower back under load.']
    ),
    ex('romanian-deadlift', 'Romanian Deadlift', 'weight_reps', 'Barbell', 'Hamstrings', ['Glutes', 'Lower Back'], 'Intermediate', true, 5.5, ['rdl', 'stiff leg deadlift'],
      [
        'Hold the barbell at hip level with feet hip-width apart and a soft, unlocked knee bend.',
        'Push your hips straight back while keeping the bar gliding down the front of your thighs.',
        'Stop as soon as your hips stop travelling back or you feel a deep hamstring stretch around mid-shin.',
        'Drive your hips forward smoothly to return upright.'
      ],
      ['Think about closing a car door behind you with your hips.', 'Keep your spine neutral from neck to tailbone.']
    ),
    ex('barbell-row', 'Barbell Row', 'weight_reps', 'Barbell', 'Back', ['Biceps', 'Rear Delts'], 'Intermediate', true, 5.5, ['bent over row', 'bb row'],
      [
        'Stand with feet shoulder-width apart and hinge forward roughly 45 degrees with a flat back.',
        'Grip the bar just outside your knees with arms hanging straight down.',
        'Pull the bar toward your lower ribs by driving your elbows behind you.',
        'Lower the bar under control to full arm hang without jerking your torso.'
      ],
      ['Keep your torso angle steady across every rep.', 'Pull with your elbows rather than curling with your wrists.']
    ),
    ex('lat-pulldown', 'Lat Pulldown', 'weight_reps', 'Cable', 'Lats', ['Biceps'], 'Beginner', true, 4.8, ['pulldown', 'wide grip pulldown'],
      [
        'Adjust the thigh pad snugly over your legs and grip the wide bar outside shoulder width.',
        'Sit tall with a slight lean back and pull your shoulder blades down first.',
        'Draw the bar down to your upper chest while driving your elbows toward your pockets.',
        'Let the bar rise slowly until your arms are fully stretched overhead.'
      ],
      ['Avoid swinging your torso backward to yank the weight.', 'Pause for half a beat at the collarbone.']
    ),
    ex('pull-up', 'Pull-up', 'bodyweight_reps', 'Bodyweight', 'Lats', ['Biceps', 'Core'], 'Intermediate', true, 5.5, ['pullup', 'overhand pullup'],
      [
        'Hang from a bar with an overhand grip slightly wider than shoulder width.',
        'Brace your core and pull your shoulder blades down out of a passive hang.',
        'Pull your chest upward toward the bar until your chin clears it.',
        'Lower yourself steadily all the way back to straight arms.'
      ],
      ['Keep your legs still rather than kicking upward.', 'Aim your chest toward the bar, not just your chin.']
    ),
    ex('chin-up', 'Chin-up', 'bodyweight_reps', 'Bodyweight', 'Biceps', ['Lats'], 'Intermediate', true, 5.5, ['chinup', 'underhand pullup'],
      [
        'Grip the bar with palms facing toward you about shoulder-width apart.',
        'Engage your shoulders and core before bending your elbows.',
        'Pull smoothly until your chin rises cleanly above the bar.',
        'Descend slowly to a full straight-arm hang.'
      ],
      ['Keep your elbows tucked forward as you pull.', 'Control the lowering phase for two seconds.']
    ),
    ex('squat', 'Squat', 'weight_reps', 'Barbell', 'Quads', ['Glutes', 'Core'], 'Intermediate', true, 6.0, ['back squat', 'barbell squat'],
      [
        'Rest the barbell across your upper back, step back from the rack, and set feet shoulder-width apart.',
        'Take a deep breath into your belly and brace your core.',
        'Sit down and back by bending hips and knees together until your thighs are at least parallel to the floor.',
        'Drive evenly through your whole foot to stand back up.'
      ],
      ['Let your knees track in line with your toes.', 'Keep your chest proud as you rise out of the bottom.']
    ),
    ex('front-squat', 'Front Squat', 'weight_reps', 'Barbell', 'Quads', ['Core', 'Glutes'], 'Advanced', true, 6.0, ['bb front squat'],
      [
        'Rest the bar across the front of your shoulders with elbows lifted high in front of you.',
        'Keep your torso upright and brace your midsection tightly.',
        'Lower straight down between your heels as deep as your mobility allows.',
        'Drive your elbows up as you stand back to the start.'
      ],
      ['Keep your elbows high so the bar stays secure on your shoulders.', 'Distribute weight evenly from heel to forefoot.']
    ),
    ex('leg-press', 'Leg Press', 'weight_reps', 'Machine', 'Quads', ['Glutes', 'Hamstrings'], 'Beginner', true, 5.0, ['sled leg press', '45 degree press'],
      [
        'Sit firmly against the backrest and place your feet shoulder-width apart in the middle of the footplate.',
        'Press the sled slightly to unlock the safety catches.',
        'Lower the platform slowly until your knees bend past 90 degrees without your lower back peeling off the pad.',
        'Push through your mid-foot to extend your legs without snapping your knees straight.'
      ],
      ['Keep your tailbone pressed flat against the seat at the bottom.', 'Re-engage the safety latches before stepping out.']
    ),
    ex('bulgarian-split-squat', 'Bulgarian Split Squat', 'weight_reps', 'Dumbbell', 'Quads', ['Glutes', 'Core'], 'Intermediate', true, 5.5, ['split squat', 'rear foot elevated'],
      [
        'Stand two feet in front of a bench holding dumbbells at your sides and rest one instep on the bench behind you.',
        'Keep your front foot flat and lean your torso slightly forward.',
        'Lower your back knee toward the floor until your front thigh is parallel.',
        'Push through your front foot to return up and finish all reps on one side before switching.'
      ],
      ['Keep most of your weight over your front leg.', 'Prevent your front knee from caving inward.']
    ),
    ex('leg-extension', 'Leg Extension', 'weight_reps', 'Machine', 'Quads', [], 'Beginner', false, 3.8, ['quad extension'],
      [
        'Align the seat back so your knees line up with the machine pivot and rest the shin pad above your ankles.',
        'Hold the side handles to stay anchored in the seat.',
        'Extend both knees smoothly until your legs are straight and squeeze your quads at the top.',
        'Lower the pad slowly back down without letting the stack slam.'
      ],
      ['Keep your hips planted on the seat throughout the rep.', 'Pause for one second at full extension.']
    ),
    ex('leg-curl', 'Leg Curl', 'weight_reps', 'Machine', 'Hamstrings', ['Calves'], 'Beginner', false, 3.8, ['hamstring curl', 'lying leg curl'],
      [
        'Adjust the machine so your knee joint aligns with the pivot and the pad rests just above your heels.',
        'Keep your hips pressed into the pad and grip the handles.',
        'Curl your heels toward your glutes in a smooth arc.',
        'Extend your legs slowly back to the starting position.'
      ],
      ['Avoid lifting your hips as you pull the weight.', 'Control the lowering phase all the way down.']
    ),
    ex('hip-thrust', 'Hip Thrust', 'weight_reps', 'Barbell', 'Glutes', ['Hamstrings'], 'Intermediate', true, 5.2, ['barbell hip thrust', 'glute thrust'],
      [
        'Sit on the floor with your upper back resting across a bench edge and a padded barbell over your hip crease.',
        'Plant your feet flat so your shins are vertical at the top.',
        'Drive through your heels to lift your hips until your torso and thighs form a straight tabletop.',
        'Squeeze your glutes at the top, then lower your hips with control.'
      ],
      ['Tuck your chin slightly and look forward instead of up at the ceiling.', 'Do not overarch your lower back at lockout.']
    ),
    ex('glute-bridge', 'Glute Bridge', 'bodyweight_reps', 'Bodyweight', 'Glutes', ['Hamstrings'], 'Beginner', false, 3.8, ['floor bridge'],
      [
        'Lie on your back with knees bent and feet flat on the floor hip-width apart.',
        'Press through your heels to raise your hips until knees, hips, and shoulders align.',
        'Hold the squeeze at the top for a full beat.',
        'Lower your hips gently back to the mat.'
      ],
      ['Keep your ribcage tucked so your glutes work rather than your lower back.', 'Push knees gently outward.']
    ),
    ex('bicep-curl', 'Bicep Curl', 'weight_reps', 'Dumbbell', 'Biceps', ['Forearms'], 'Beginner', false, 3.5, ['db curl', 'dumbbell curl'],
      [
        'Stand tall holding a dumbbell in each hand at your sides with palms facing forward.',
        'Keep your upper arms pinned quietly beside your ribs.',
        'Curl the weights up toward your shoulders without swinging your hips.',
        'Lower the dumbbells smoothly until your elbows are fully extended.'
      ],
      ['Keep your elbows stationary throughout the curl.', 'Avoid arching your back to heave heavy weights.']
    ),
    ex('hammer-curl', 'Hammer Curl', 'weight_reps', 'Dumbbell', 'Biceps', ['Forearms'], 'Beginner', false, 3.5, ['neutral curl', 'db hammer'],
      [
        'Hold dumbbells at your sides with palms facing inward toward your thighs.',
        'Keep your elbows tucked at your sides and brace your trunk.',
        'Curl the weights upward while keeping thumbs pointing up.',
        'Lower back down under full control.'
      ],
      ['Keep wrists straight and neutral.', 'Move only at the elbow joint.']
    ),
    ex('preacher-curl', 'Preacher Curl', 'weight_reps', 'Machine', 'Biceps', ['Forearms'], 'Beginner', false, 3.5, ['machine curl', 'scott curl'],
      [
        'Adjust the seat height so your armpits rest comfortably over the top of the angled pad.',
        'Grip the handles with arms extended down the pad.',
        'Curl the handles upward until your biceps are fully contracted.',
        'Lower the weight slowly until your arms are nearly straight without snapping your elbows.'
      ],
      ['Keep the backs of your upper arms glued to the pad.', 'Use a smooth tempo on the way down.']
    ),
    ex('tricep-pushdown', 'Tricep Pushdown', 'weight_reps', 'Cable', 'Triceps', ['Shoulders'], 'Beginner', false, 3.5, ['cable pushdown', 'rope pushdown'],
      [
        'Stand facing a high pulley with a bar or rope attachment gripped at chest height.',
        'Tuck your elbows snugly against your sides.',
        'Press the handle straight down until your arms lock out fully.',
        'Allow your forearms to rise slowly back to chest level without letting your elbows drift forward.'
      ],
      ['Keep your shoulders down and back.', 'Lock out cleanly at the bottom of each rep.']
    ),
    ex('skull-crusher', 'Skull Crusher', 'weight_reps', 'Barbell', 'Triceps', ['Shoulders'], 'Intermediate', false, 4.0, ['lying tricep extension', 'ez bar extension'],
      [
        'Lie flat on a bench holding a barbell straight above your chest with hands shoulder-width apart.',
        'Angle your upper arms slightly back behind vertical.',
        'Bend only at the elbows to lower the bar smoothly toward the top of your head or just behind it.',
        'Extend your elbows powerfully back to the starting position.'
      ],
      ['Keep your elbows pointing toward the ceiling rather than flaring wide.', 'Move smoothly around the bottom.']
    ),
    ex('dip', 'Dip', 'bodyweight_reps', 'Bodyweight', 'Triceps', ['Chest', 'Shoulders'], 'Intermediate', true, 5.2, ['parallel bar dip', 'tricep dip'],
      [
        'Support yourself on parallel dip bars with arms locked and shoulders pushed down.',
        'Cross your ankles behind you and lean slightly forward if targeting chest, or stay upright for triceps.',
        'Lower until your upper arms are roughly parallel to the floor.',
        'Press evenly back up to full lockout.'
      ],
      ['Avoid letting your shoulders roll forward at the bottom.', 'Stop if you feel pinching at the front of the shoulder.']
    ),
    ex('plank', 'Plank', 'duration', 'Bodyweight', 'Core', ['Shoulders'], 'Beginner', false, 3.5, ['forearm plank', 'front plank'],
      [
        'Place your forearms on the mat with elbows directly beneath your shoulders.',
        'Step your feet back and lift your hips into one straight line.',
        'Squeeze your glutes and draw your belly button gently toward your spine.',
        'Hold steady while breathing smoothly through your nose.'
      ],
      ['Do not let your hips pike high or dip toward the floor.', 'Keep your neck long by looking between your hands.']
    ),
    ex('hanging-leg-raise', 'Hanging Leg Raise', 'bodyweight_reps', 'Bodyweight', 'Core', ['Grip'], 'Intermediate', false, 4.2, ['leg raise', 'hanging knee raise'],
      [
        'Hang steadily from a pull-up bar with straight arms and engaged shoulders.',
        'Avoid swinging by lightly bracing your abs before each rep.',
        'Curl your pelvis upward and raise your legs (or knees) to hip height or higher.',
        'Lower your legs slowly back to the dead hang without swinging.'
      ],
      ['Think about curling your tailbone forward rather than just lifting your feet.', 'Pause briefly at the bottom between reps.']
    ),
    ex('rowing', 'Rowing', 'distance_duration', 'Cardio', 'Back', ['Legs', 'Cardio'], 'Beginner', true, 7.0, ['erg', 'rowing machine'],
      [
        'Strap your feet securely and grip the handle with straight arms and a tall spine.',
        'Begin each stroke by driving powerfully backward with your legs.',
        'Once your legs are nearly straight, lean back slightly and pull the handle to your lower ribs.',
        'Reverse the sequence: extend arms, hinge forward, then bend knees back to the catch.'
      ],
      ['Think legs, body, arms on the drive — arms, body, legs on the return.', 'Keep your shoulders relaxed away from your ears.']
    ),
    ex('bent-over-rear-delt-raise', 'Bent-Over Rear Delt Raise', 'weight_reps', 'Dumbbell', 'Rear Delts', ['Upper Back'], 'Beginner', false, 3.5, ['rear delt fly', 'reverse fly'],
      [
        'Hold light dumbbells and hinge forward at the hips until your torso is nearly parallel to the floor.',
        'Let your arms hang down with a soft bend at the elbows.',
        'Sweep both arms out to the sides until your upper arms align with your shoulders.',
        'Lower the weights slowly back under your chest.'
      ],
      ['Avoid bouncing your torso to swing the weights up.', 'Keep your neck aligned with your spine.']
    ),
    ex('goblet-squat', 'Goblet Squat', 'weight_reps', 'Dumbbell', 'Quads', ['Glutes', 'Core'], 'Beginner', true, 5.2, ['db goblet squat', 'kb goblet squat'],
      [
        'Hold one dumbbell vertically against your upper chest by cupping the top end with both hands.',
        'Stand with feet slightly wider than shoulder width and toes turned out gently.',
        'Squat down between your knees with your elbows tracking inside your thighs.',
        'Drive through your mid-foot to stand tall.'
      ],
      ['Keep the dumbbell tight against your chest the whole time.', 'Stay tall through your torso at the bottom.']
    ),
    ex('kettlebell-swing', 'Kettlebell Swing', 'weight_reps', 'Kettlebell', 'Glutes', ['Hamstrings', 'Core', 'Cardio'], 'Intermediate', true, 7.5, ['kb swing', 'russian swing'],
      [
        'Stand behind a kettlebell with feet wider than shoulders, hinge back, and tilt the handle toward you.',
        'Hike the bell high between your thighs like a football snap.',
        'Snap your hips forward sharply to stand tall, letting the bell float to chest height.',
        'Wait until your forearms touch your hips before hinging back into the next rep.'
      ],
      ['Power comes from your hips, not your arms.', 'Lock out your knees and glutes at the top like a standing plank.']
    ),
    ex('leg-press-calf-raise', 'Leg Press Calf Raise', 'weight_reps', 'Machine', 'Calves', [], 'Beginner', false, 3.5, ['calf press'],
      [
        'Sit in the leg press with only the balls of your feet resting on the bottom edge of the plate.',
        'Keep your knees almost straight with a slight soft unlock.',
        'Let your heels drop forward for a full calf stretch, then press up onto your tiptoes.',
        'Pause briefly at peak contraction before lowering slowly.'
      ],
      ['Make sure your feet are far enough onto the plate that they cannot slip.', 'Use a full, unhurried range of motion.']
    ),
    ex('tricep-kickback', 'Tricep Kickback', 'weight_reps', 'Dumbbell', 'Triceps', ['Shoulders'], 'Beginner', false, 3.5, ['db kickback'],
      [
        'Hinge forward with one hand braced on a bench and hold a light dumbbell in the other.',
        'Lift your upper arm until it is parallel to the floor and pin your elbow there.',
        'Extend your forearm straight back until your arm is fully straight.',
        'Bend your elbow slowly back to 90 degrees without dropping your upper arm.'
      ],
      ['Keep your upper arm locked parallel to your torso.', 'Pause for one count at full extension.']
    ),
    ex('farmer-carry', 'Farmer Carry', 'distance_duration', 'Dumbbell', 'Forearms', ['Upper Back', 'Core'], 'Beginner', true, 5.5, ['farmers walk', 'loaded carry'],
      [
        'Pick up a pair of heavy dumbbells safely by bending your legs and keeping your spine tall.',
        'Pull your shoulders back and down while bracing your midsection.',
        'Walk forward with brisk, controlled steps without letting the weights swing.',
        'Set the weights down cleanly by squatting rather than rounding your back.'
      ],
      ['Keep your ribcage stacked over your pelvis as you walk.', 'Grip the center of each handle tightly.']
    ),
    ex('crunch', 'Crunch', 'bodyweight_reps', 'Bodyweight', 'Core', [], 'Beginner', false, 3.2, ['ab crunch'],
      [
        'Lie on your back with knees bent, feet flat, and fingertips resting lightly behind your ears.',
        'Exhale as you curl your ribs toward your pelvis, lifting only your shoulder blades off the mat.',
        'Hold the top squeeze for one second.',
        'Lower your upper back smoothly down without pulling on your neck.'
      ],
      ['Keep a fist-sized space between your chin and chest.', 'Move from your ribs rather than swinging your elbows.']
    ),
    ex('russian-twist', 'Russian Twist', 'bodyweight_reps', 'Bodyweight', 'Core', ['Shoulders'], 'Beginner', false, 3.8, ['seated twist'],
      [
        'Sit on the mat with knees bent and lean back slightly until your core engages.',
        'Clasp your hands together in front of your chest.',
        'Rotate your ribcage smoothly from one side to the other, tapping beside each hip.',
        'Keep your chest lifted and breathe steadily throughout.'
      ],
      ['Turn your whole torso rather than just waving your hands side to side.', 'Keep heels grounded for more stability if needed.']
    ),
    ex('treadmill-incline-walk', 'Treadmill Incline Walk', 'distance_duration', 'Cardio', 'Legs', ['Glutes', 'Cardio'], 'Beginner', true, 6.0, ['incline walk', 'treadmill walk'],
      [
        'Set the treadmill incline between 6% and 12% and choose a brisk, sustainable walking pace.',
        'Walk tall without holding onto the front console or side rails.',
        'Swing your arms naturally and push smoothly through your midfoot and glutes.',
        'Reduce incline and speed gradually for a two-minute cool-down.'
      ],
      ['Avoid leaning forward onto the handrails, which lowers the actual work.', 'Keep your stride natural rather than over-striding.']
    ),
    ex('calf-raise', 'Calf Raise', 'bodyweight_reps', 'Bodyweight', 'Calves', [], 'Beginner', false, 3.2, ['standing calf raise'],
      [
        'Stand on the edge of a step or flat floor with feet hip-width apart and hold a rail lightly for balance.',
        'Lower your heels slowly below the step if elevated until you feel a stretch.',
        'Press up high onto the balls of your feet and pause for one second.',
        'Lower back down under control.'
      ],
      ['Avoid bouncing quickly at the bottom.', 'Keep weight balanced across your big and second toes.']
    ),
    ex('burpee', 'Burpee', 'bodyweight_reps', 'Bodyweight', 'Legs', ['Chest', 'Shoulders', 'Core', 'Cardio'], 'Intermediate', true, 8.0, ['full burpee'],
      [
        'Stand with feet shoulder-width apart, squat down, and place your hands flat on the floor.',
        'Step or jump your feet back into a firm plank position.',
        'Step or jump your feet back outside your hands and stand up explosively with a small hop.',
        'Land softly with bent knees right into the next rep.'
      ],
      ['Keep your core tight when jumping back into the plank so your hips do not sag.', 'Step feet back one at a time to lower impact.']
    ),
  ];
})(window.P = window.P || {});
