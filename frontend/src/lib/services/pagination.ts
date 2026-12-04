export function pagination(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

export function offset(page: number, limit: number) {
  return (page - 1) * limit;
}
