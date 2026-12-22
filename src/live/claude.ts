import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { z } from 'zod'

/** One request, one structured answer. */
export async function askClaude<T extends z.ZodType>(system: string, input: object, shape: T): Promise<{ output: z.infer<T>; model: string }> {
  const response = await new Anthropic().beta.messages.parse({
    model: 'claude-opus-5-6',
    max_tokens: 16000,
    // If a safety check declines the request, the API retries it on another Claude model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system,
    messages: [{ role: 'user', content: JSON.stringify(input, null, 1) }],
    output_config: { effort: 'medium', format: betaZodOutputFormat(shape) },
  })
  if (response.stop_reason !== 'end_turn' || !response.parsed_output) {
    throw new Error(`Claude returned nothing usable: ${response.stop_reason}`)
  }
  return { output: response.parsed_output as z.infer<T>, model: response.model }
}

export function refuseIf(problems: string[]): void {
  if (problems.length) throw new Error(`Claude's answer failed its checks: ${problems.join('. ')}`)
}
