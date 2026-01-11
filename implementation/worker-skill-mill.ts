// workers/skill-mill/handlers/gap.ts
export async function calculateSkillGap(
  student: StudentStateVector,
  env: Env
): Promise<GapVector> {
  const target = await env.STUDENT_STATE.prepare(
    'SELECT target FROM curriculum WHERE week = ? AND track = ?'
  ).bind(student.curriculum_week, student.curriculum_track).first();
  
  const rawGap = subtractVectors(target, student.skills);
  const scaledGap = applyVelocityScaling(rawGap, student.velocity);
  const boundedGap = applySafetyBounds(scaledGap, 0.05, 0.5);
  
  return {
    vector: boundedGap,
    urgency: calculateDeadlineUrgency(student.next_deadline),
    estimated_time_hours: estimateTime(boundedGap, student.velocity)
  };
}