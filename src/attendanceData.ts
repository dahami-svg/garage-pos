export type AttendanceRecord = {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  date: string;
  clockIn: string;
  clockOut: string | null;
  status: 'Present' | 'Absent' | 'Late' | 'Half Day' | 'On Leave';
  totalHours: string;
  notes: string;
};

export const initialAttendance: AttendanceRecord[] = [
  {
    id: 'ATT-001',
    employeeId: 'EMP-001',
    employeeName: 'Kasun Mendir',
    department: 'Workshop',
    date: '2026-03-30',
    clockIn: '08:00 AM',
    clockOut: '05:00 PM',
    status: 'Present',
    totalHours: '9 hr',
    notes: 'Regular shift',
  },
];