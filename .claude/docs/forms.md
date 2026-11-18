# Forms

- Define each form's shape and validation as a Zod schema, derive its type with `z.infer<typeof schema>`, and pass `zodResolver(schema)` (from `@hookform/resolvers/zod`) to `useForm`. Reuse the same schema in the route `action` with `schema.safeParse` so client and server validation match.
