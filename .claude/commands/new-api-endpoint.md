---
name: new-api-endpoint
description: Create a new API endpoint following project conventions: route, validation, handler, error handling, auth, and tests
---

# API Endpoint Builder

Create a production-ready API endpoint following project conventions.

## Process

### Step 1 — Research
- Read existing API routes to learn patterns (file structure, middleware, validation)
- Check auth setup (NextAuth, Clerk, custom JWT, etc.)
- Identify validation library (Zod, Joi, etc.)
- Check error handling conventions

### Step 2 — Design
- HTTP method + route path
- Request schema (params, query, body)
- Response schema (success + error)
- Auth/permission requirements
- Rate limiting needs

### Step 3 — Build
1. **Route file** in the correct directory
2. **Input validation** with the project's validation library
3. **Auth middleware** applied
4. **Handler** with proper error handling
5. **Consistent error format** matching existing API responses
6. **Type-safe** request and response

### Step 4 — Test
- Integration test: happy path
- Integration test: auth failure (401/403)
- Integration test: validation failure (400)
- Integration test: not found (404)

## Example

```typescript
// POST /api/teams/:teamId/invitations

// 1. Input schema
const InviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['member', 'admin']),
});

// 2. Handler
export async function POST(req: Request, { params }: { params: { teamId: string } }) {
  const session = await requireAuth(req);                    // 401 if not logged in
  const team = await requireTeamAdmin(session, params.teamId); // 403 if not admin
  const body = InviteSchema.parse(await req.json());         // 400 if invalid

  const invitation = await createInvitation({
    teamId: team.id,
    email: body.email,
    role: body.role,
    invitedBy: session.userId,
  });

  await sendInviteEmail(invitation);

  return Response.json({ invitation }, { status: 201 });
}
```

## Rules
- Follow existing route file structure exactly
- Never skip input validation
- Always handle auth before business logic
- Return consistent error shapes
- Log meaningful context on errors (but never log secrets/tokens)
