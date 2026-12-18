export const exercises = {
  Chest: ['Bench Press','Incline Dumbbell Press','Incline Bench Press','Dumbbell Bench Press','Cable Fly','Chest Press','Dips','Push-Up','Pec Deck'],
  Back: ['Deadlift','Pull-Up','Lat Pulldown','Barbell Row','Seated Cable Row','Chin-Up','Dumbbell Row','T-Bar Row','Back Extension'],
  Shoulders: ['Overhead Press','Shoulder Press','Lateral Raise','Front Raise','Reverse Fly','Face Pull','Arnold Press','Shrug'],
  Arms: ['Barbell Curl','Dumbbell Curl','Hammer Curl','Preacher Curl','Cable Curl','Triceps Pushdown','Skull Crusher','Triceps Extension','Wrist Curl'],
  Legs: ['Squat','Front Squat','Goblet Squat','Romanian Deadlift','Leg Press','Leg Extension','Leg Curl','Calf Raise','Hip Thrust','Lunge','Bulgarian Split Squat','Hack Squat','Step-Up','Glute Bridge','Sumo Deadlift'],
  Core: ['Crunch','Cable Crunch','Hanging Leg Raise','Ab Wheel Rollout','Sit-Up','Russian Twist']
}

export const defaults = [
  {id:'routine-push', name:'Push', art:0, items:['Bench Press','Incline Dumbbell Press','Overhead Press','Lateral Raise','Triceps Pushdown']},
  {id:'routine-pull', name:'Pull', art:1, items:['Deadlift','Lat Pulldown','Seated Cable Row','Face Pull','Barbell Curl']},
  {id:'routine-legs', name:'Legs', art:2, items:['Squat','Romanian Deadlift','Leg Press','Leg Curl','Leg Extension','Calf Raise']}
]
export const measures = ['Weight','Chest','Waist','Hips','Arm','Thigh','Calf']

// Get the local calendar day without shifting it into another time zone.
export function day(date = new Date()) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}

// Find a Monday and the following six days even across daylight saving changes.
export function week(offset, date = new Date()) {
  const start = new Date(date)
  start.setDate(date.getDate() - (date.getDay()+6)%7 + offset*7)
  const result = []
  for (let i=0;i<7;i++) {
    result.push(day(start))
    start.setDate(start.getDate()+1)
  }
  return result
}

// Sort log entries by their local day, then by their start time.
export function newest(a,b) {
  return b.date.localeCompare(a.date) || b.started-a.started
}

// Convert kilograms only for display and input.
export function factor(unit) {
  return unit === 'lb' ? 1/0.45359237 : 1
}

// Round the number that the lifter sees.
export function rounded(n) {
  return Number(n.toFixed(2))
}

// Count sets and total the weight moved.
export function stats(workout) {
  let volume = 0, sets = 0
  for (const exercise of workout.items) {
    for (const set of exercise.sets) {
      volume += set.kg * set.reps
      sets++
    }
  }
  return {sets,volume}
}

// Calculate best sets from the current history so edits also update records.
export function progress(workouts) {
  const lifts = new Map()
  for (const w of [...workouts].sort(newest).reverse()) {
    for (const item of w.items) {
      if (!lifts.has(item.name)) lifts.set(item.name,{points:[],best:-1})
      const lift = lifts.get(item.name)
      let kg = -1, reps = 0
      for (const set of item.sets) {
        if (set.kg > kg || set.kg === kg && set.reps > reps) {
          kg = set.kg
          reps = set.reps
        }
      }
      if (kg > lift.best || kg === lift.best && reps > lift.reps) {
        Object.assign(lift,{best:kg,reps,date:w.date,id:w.id})
      }
      lift.points.push({date:w.date,kg,reps})
    }
  }
  return lifts
}
