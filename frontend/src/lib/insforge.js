import { createClient } from '@insforge/sdk';

const insforge = createClient({
  baseUrl: 'https://i87sech2.us-east.insforge.app',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4NjY2Mjh9.8fTzEYPibrL_HHZkXJC84yRKSqEjDCbAqrBg_1rJUjY'
});

export default insforge;
