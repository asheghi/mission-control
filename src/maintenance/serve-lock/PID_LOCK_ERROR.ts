// Kernel-owned cooperative locks for serve and restore. Metadata is diagnostic,
// not proof of ownership: flock is released even on SIGKILL or a machine reboot.
// NEVER unlink these files: contenders must always lock the same stable inode.

export const PID_LOCK_ERROR = -1;
