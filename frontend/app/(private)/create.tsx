import { router } from 'expo-router';
import { api, errorMessage } from '../../src/api';
import TaskForm from '../../src/components/TaskForm';
import { showAlert } from '../../src/dialog';
import { applyReminder } from '../../src/notifications';
import { useAppDispatch } from '../../src/store/hooks';
import { createTask } from '../../src/store/taskSlice';
import type { PickedPhoto, TaskInput } from '../../src/types';

export default function CreateTaskScreen() {
  const dispatch = useAppDispatch();

  const submit = async (input: TaskInput, photo: PickedPhoto | null) => {
    const result = await dispatch(createTask(input));
    if (!createTask.fulfilled.match(result)) {
      return showAlert('Gagal menyimpan', result.payload ?? 'Coba lagi');
    }

    const problems: string[] = [];
    if (!(await applyReminder(result.payload))) problems.push('Pengingat gagal dijadwalkan.');
    if (photo) {
      try {
        await api.uploadPhoto(result.payload.id, photo);
      } catch (error) {
        problems.push(`Foto gagal diunggah: ${errorMessage(error)}`);
      }
    }

    if (router.canGoBack()) router.back();
    else router.replace('/');

    if (problems.length) showAlert('Tugas tersimpan dengan catatan', problems.join('\n'));
  };

  return <TaskForm submitLabel="Simpan Tugas" onSubmit={submit} />;
}