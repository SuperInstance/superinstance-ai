import { StudentStateVector, GapVector, Env } from '../types';
import { subtractVectors, scaleVector, normalizeVector } from '../lib/vector-math';

export async function calculateSkillGap(
  req: Request,
  env: Env
): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json'
  };

  try {
    const studentId = req.headers.get('X-Student-ID');
    if (!studentId) {
      return new Response(JSON.stringify({ error: 'Missing X-Student-ID' }), {
        status: 400,
        headers: corsHeaders
      });
    }

    // Try cache first
    const cacheKey = `gap:${studentId}`;
    const cached = await env.GAP_CACHE.get(cacheKey, { type: 'json' });
    if (cached) {
      return new Response(JSON.stringify(cached), { headers: corsHeaders });
    }

    // Fetch student state from D1
    const student = await env.STUDENT_STATE.prepare(
      'SELECT * FROM students WHERE id = ?'
    ).bind(studentId).first() as unknown as StudentStateVector;

    if (!student) {
      return new Response(JSON.stringify({ error: 'Student not found' }), {
        status: 404,
        headers: corsHeaders
      });
    }

    // Fetch curriculum target
    const target = await env.STUDENT_STATE.prepare(
      'SELECT target FROM curriculum WHERE track = ? AND week = ?'
    ).bind(student.curriculum_track, student.curriculum_week).first();

    if (!target) {
      return new Response(JSON.stringify({ error: 'Curriculum target not found' }), {
        status: 404,
        headers: corsHeaders
      });
    }

    // Calculate raw gap
    const rawGap = subtractVectors(JSON.parse(target.target as string), student.skills);
    
    // Scale by velocity
    const velocityMultiplier = student.velocity.skill_gain_per_hour / 0.1;
    const scaledGap = scaleVector(rawGap, velocityMultiplier);
    
    // Apply interest amplification
    const topInterest = Object.entries(student.interests)
      .sort(([,a], [,b]) => b - a)[0][0];
    if (student.interests[topInterest] > 0.5) {
      Object.keys(scaledGap).forEach(skill => {
        if (skill.includes(topInterest.split('_')[0])) {
          scaledGap[skill] *= 1.2;
        }
      });
    }

    // Apply safety bounds
    Object.keys(scaledGap).forEach(skill => {
      scaledGap[skill] = Math.max(0.05, Math.min(0.5, scaledGap[skill]));
    });

    // Calculate urgency
    const urgency = student.next_deadline 
      ? Math.min(1.0, (Date.now() - new Date(student.next_deadline).getTime()) / (7 * 24 * 60 * 60 * 1000))
      : 0.5;

    const gapVector: GapVector = {
      vector: scaledGap,
      urgency,
      estimated_time_hours: Object.values(scaledGap).reduce((sum, v) => sum + v * 10, 0)
    };

    // Cache for 1 hour
    await env.GAP_CACHE.put(cacheKey, JSON.stringify(gapVector), {
      expirationTtl: 3600
    });

    return new Response(JSON.stringify(gapVector), { headers: corsHeaders });

  } catch (e) {
    console.error('Error in calculateSkillGap:', e);
    return new Response(
      JSON.stringify({ error: 'Internal error', message: e.message }),
      { status: 500, headers: corsHeaders }
    );
  }
}