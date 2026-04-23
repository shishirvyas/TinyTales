# RULES.md

## Global Engineering Rules

### Code Quality

- Use strict TypeScript
- No any unless unavoidable
- Prefer composition over inheritance
- Reusable services
- Clean interfaces
- SOLID principles

---

### UI Rules

Use premium SaaS UI:

- modern spacing
- responsive
- accessible
- keyboard friendly
- loading states
- empty states
- error states

---

### Backend Rules

All APIs require:

- validation
- auth where needed
- structured responses
- error handling
- logs
- rate limiting if public

---

### Security Rules

Never expose:

- API keys
- secrets
- tokens

Use:

- env vars
- signed URLs
- server-only secrets

---

### Database Rules

Use migrations.

Every table should consider:

- id
- createdAt
- updatedAt

Use indexes on hot queries.

---

### Queue Rules

All long-running tasks go to workers:

- story generation
- image generation
- voice generation
- rendering
- publishing

Retry safely.

---

### Testing Rules

Critical flows need tests:

- auth
- billing
- project creation
- generation pipeline
- publish flow

---

### Logging Rules

Use structured logs:

- job started
- job failed
- retries
- user actions

---

### AI Integration Rules

Use provider abstraction:

/providers/openai
/providers/elevenlabs
/providers/video

Easy to swap vendors.

---

### Cost Rules

Track usage:

- tokens
- renders
- voice minutes
- storage

---

### Performance Rules

- lazy load heavy UI
- paginate lists
- cache reads
- optimize images

---

### Git Rules

Small clean commits.

---

### If Blocked

Refactor around blocker.
Do not stop progress.
