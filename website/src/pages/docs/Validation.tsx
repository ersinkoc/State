import { CodeBlock } from '@/components/code/CodeBlock';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft } from 'lucide-react';

const basicValidationCode = `import { createStore, validate, type ValidationAPI, type ValidationError } from '@oxog/state';

const store = createStore({
  email: '',
  password: '',
  age: 0,
}).use(
  validate({
    // A function may return a boolean, a list of errors or { valid, errors }
    schema: (state) => {
      const errors: ValidationError[] = [];

      if (!state.email.includes('@')) {
        errors.push({ path: ['email'], message: 'Invalid email address' });
      }
      if (state.password.length < 8) {
        errors.push({ path: ['password'], message: 'Password must be at least 8 characters' });
      }
      if (state.age < 0 || state.age > 150) {
        errors.push({ path: ['age'], message: 'Age must be between 0 and 150' });
      }

      return errors;
    },
  })
);

// The plugin adds validate/isValid/getErrors/clearErrors to the store
const form = store as typeof store & ValidationAPI;

const result = form.validate();
console.log(result.valid);                 // false
console.log(result.errors.map((e) => e.path[0])); // ['email', 'password']`;

const zodValidationCode = `import { createStore, validate, type ValidationAPI } from '@oxog/state';
import { z } from 'zod';

// Define schema with Zod
const userSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password too short'),
  age: z.number().min(0).max(150),
  profile: z.object({
    name: z.string().min(1, 'Name required'),
    bio: z.string().max(500, 'Bio too long').optional(),
  }),
});

const store = createStore({
  email: '',
  password: '',
  age: 0,
  profile: { name: '', bio: '' },
}).use(
  validate({
    schema: userSchema, // Zod (safeParse) and Yup (validateSync) schemas are detected
    onError: (errors) => {
      console.error('Validation failed:', errors.map((e) => \`\${e.path.join('.')}: \${e.message}\`));
    },
  })
);

// Validation runs after every change ('change' is the default timing)
store.setState({ email: 'not-an-email' }); // onError is called

const form = store as typeof store & ValidationAPI;
console.log(form.isValid()); // false`;

const timingValidationCode = `import { createStore, validate, type ValidationAPI } from '@oxog/state';

const store = createStore({ value: 0 }).use(
  validate({
    schema: (state) => (state.value >= 0 ? [] : [{ path: ['value'], message: 'Must be >= 0' }]),

    // 'change' (default): validate after every state change
    // 'manual': only when validate() is called ('commit' currently behaves like 'manual')
    on: 'manual',

    onError: (errors) => console.error('Invalid state:', errors),

    // Make validate() throw an Error when validation fails
    throwOnError: true,
  })
);

const form = store as typeof store & ValidationAPI;

// Validation never blocks an update: the state changes...
store.setState({ value: -1 });
console.log(store.getState().value); // -1

// ...and validate() reports (here: throws) afterwards
try {
  form.validate();
} catch (error) {
  console.log((error as Error).message); // 'Validation failed: value: Must be >= 0'
}`;

const asyncValidationCode = `import { createStore, createAsyncValidator, combineValidators, createFieldValidator } from '@oxog/state';

interface SignupState {
  username: string;
}

const store = createStore<SignupState>({ username: '' });

// Synchronous rules, usable as a validate() schema
const usernameRules = combineValidators<SignupState>(
  createFieldValidator('username', (u: string) => u.length >= 3, 'Too short'),
  createFieldValidator('username', (u: string) => /^[a-zA-Z0-9_]+$/.test(u), 'Invalid characters')
);

// Asynchronous check: the validate plugin is synchronous, so call it yourself
const checkAvailability = createAsyncValidator<SignupState>(async (state) => {
  const response = await fetch(\`/api/check-username?u=\${state.username}\`);
  const { available } = await response.json();
  return available ? [] : [{ path: ['username'], message: 'Username taken' }];
});

store.setState({ username: 'ab' });
console.log(usernameRules(store.getState()).errors.map((e) => e.message)); // ['Too short']

store.setState({ username: 'ada_l' });
const remote = await checkAvailability(store.getState());
console.log(remote.valid);`;

const reactValidationCode = `import type { FormEvent } from 'react';
import { createStore, validate, useStore, useSetState, type ValidationAPI, type ValidationError } from '@oxog/state';

const store = createStore({
  email: '',
  password: '',
}).use(
  validate({
    schema: (state) => {
      const errors: ValidationError[] = [];
      if (!state.email.includes('@')) {
        errors.push({ path: ['email'], message: 'Invalid email' });
      }
      if (state.password.length < 8) {
        errors.push({ path: ['password'], message: 'Password too short' });
      }
      return errors;
    },
  })
);

const formStore = store as typeof store & ValidationAPI;

function LoginForm() {
  // Re-render on changes; validation has already run when the component renders
  const { email, password } = useStore(formStore);
  const setState = useSetState(formStore);

  const errors = formStore.getErrors();
  const fieldError = (field: string) => errors.find((e) => e.path[0] === field)?.message;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (formStore.validate().valid) {
      // Submit form
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <input type="email" value={email} onChange={(e) => setState({ email: e.target.value })} />
        {fieldError('email') && <span className="error">{fieldError('email')}</span>}
      </div>

      <div>
        <input type="password" value={password} onChange={(e) => setState({ password: e.target.value })} />
        {fieldError('password') && <span className="error">{fieldError('password')}</span>}
      </div>

      <button type="submit">Login</button>
    </form>
  );
}`;

export function Validation() {
  return (
    <div className="container max-w-screen-xl mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <h1 className="text-4xl font-bold">Validation</h1>
          <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full">
            New in v1.2
          </span>
        </div>
        <p className="text-xl text-muted-foreground mb-8">
          Schema-agnostic state validation with Zod, Yup, or custom validators
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none">
          <h2 className="text-2xl font-semibold mb-4">Why Validation?</h2>
          <p className="text-muted-foreground mb-4">
            The validation plugin checks your state against a schema and reports errors. It runs
            after the state has changed and does not reject updates. It accepts Zod-like
            (<code>safeParse</code>) and Yup-like (<code>validateSync</code>) schemas or a function.
          </p>

          <h2 className="text-2xl font-semibold mb-4">Basic Validation</h2>
          <p className="text-muted-foreground mb-4">
            Pass a validator function as <code>schema</code>:
          </p>
          <CodeBlock code={basicValidationCode} language="typescript" filename="validation.ts" />

          <h2 className="text-2xl font-semibold mb-4">Zod Integration</h2>
          <p className="text-muted-foreground mb-4">
            Use Zod schemas directly for type-safe validation:
          </p>
          <CodeBlock code={zodValidationCode} language="typescript" filename="zod.ts" />

          <h2 className="text-2xl font-semibold mb-4">Validation Timing</h2>
          <p className="text-muted-foreground mb-4">
            Control when validation runs and whether <code>validate()</code> throws:
          </p>
          <CodeBlock code={timingValidationCode} language="typescript" filename="timing.ts" />

          <h2 className="text-2xl font-semibold mb-4">Async Validation</h2>
          <p className="text-muted-foreground mb-4">
            Build validators with the helper functions; async validators are called manually:
          </p>
          <CodeBlock code={asyncValidationCode} language="typescript" filename="async.ts" />

          <h2 className="text-2xl font-semibold mb-4">React Integration</h2>
          <p className="text-muted-foreground mb-4">
            There is no validation hook; read <code>getErrors()</code> while rendering with <code>useStore</code>:
          </p>
          <CodeBlock code={reactValidationCode} language="typescript" filename="form.tsx" />

          <h2 className="text-2xl font-semibold mb-4">Supported Schema Libraries</h2>
          <ul className="list-disc list-inside text-muted-foreground space-y-2">
            <li><strong>Zod</strong> (any object with <code>safeParse</code>): issues become <code>{'{ path, message, rule }'}</code> errors</li>
            <li><strong>Yup</strong> (any object with <code>validateSync</code>): pass the schema directly</li>
            <li><strong>Custom</strong>: a function returning a boolean, an array of errors or <code>{'{ valid, errors }'}</code></li>
          </ul>
        </div>

        <div className="flex justify-between items-center mt-12 pt-8 border-t border-border">
          <Link
            to="/docs/effects"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Effects
          </Link>
          <Link
            to="/docs/testing"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            Testing
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
