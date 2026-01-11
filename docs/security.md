# Security Model: The Capability Mill

## Principle: "Capabilities, Not Permissions"

Students don't have "roles"—they have **capability tokens** derived from their skill level.

## Capability Token Structure

```typescript
interface CapabilityToken {
  issuer: "superinstance.ai",
  subject: "student_maya_001",
  capabilities: {
    max_gpu_concurrent: number;  // Derived from safety_practices
    can_export_firmware: boolean; // Requires fuse_grade &gt;= 2
    can_access_bazaar: boolean;   // Requires 3+ puzzles solved
    can_share_hardware: boolean;  // Requires parent consent + local GPU
  },
  expires: ISOString,
  signature: string // Ed25519 signature
}