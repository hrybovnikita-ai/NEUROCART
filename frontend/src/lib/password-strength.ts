export type PasswordStrength = {
  score: number;
  label: string;
  barClass: string;
  textClass: string;
};

export function getPasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return {
      score: 0,
      label: "Enter a password",
      barClass: "bg-zinc-700",
      textClass: "text-zinc-500",
    };
  }

  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  if (points <= 1) {
    return { score: 1, label: "Weak", barClass: "bg-red-500/80", textClass: "text-red-400" };
  }
  if (points === 2) {
    return { score: 2, label: "Fair", barClass: "bg-amber-500/80", textClass: "text-amber-300" };
  }
  if (points === 3 || points === 4) {
    return { score: 3, label: "Good", barClass: "bg-lime-500/80", textClass: "text-lime-300" };
  }
  return { score: 4, label: "Strong", barClass: "bg-lime-400", textClass: "text-lime-300" };
}