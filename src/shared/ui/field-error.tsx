interface FieldErrorProps {
  id: string;
  errors?: string[];
}

export function FieldError({ id, errors }: FieldErrorProps) {
  if (!errors?.length) return null;
  return (
    <p id={id} className="text-sm text-danger">
      {errors[0]}
    </p>
  );
}
