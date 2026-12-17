const { prisma } = await import('./backend/src/config/prisma.ts');
const rows = await prisma.expenses.findMany({ take: 5, orderBy: { id: 'desc' }, select: { id:true, expense_code:true, expense_date:true, amount:true, expense_status:true, description:true } });
console.log(JSON.stringify(rows.map(r=>({ ...r, id: r.id.toString(), amount: r.amount.toString(), expense_date: r.expense_date, expense_date_iso: r.expense_date?.toISOString?.() })), null, 2));
await prisma.$disconnect();
