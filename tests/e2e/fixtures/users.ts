export const passwords = {
    "web-demo": "j8SBYVMJ0whQwCH7Effd",
    "web-empty": "fdFdLnoGdEXmRfXYta9u",
    "web-pass": "smHN35VFUhXkxNar3RLs",
    "web-delete": "DSIgnZs7qXM42KpEjQpd",
} as const;

export type Username = keyof typeof passwords;
