import { router } from 'expo-router';
import { useSafeTimeout } from '../../constants/motion';
import { api, errorMessage } from '../../src/api';
import TaskForm from '../../src/components/TaskForm';
import { showAlert } from '../../src/dialog';
import { applyReminder } from '../../src/notifications';
import { fetchCategories } from '../../src/store/categorySlice';
import { useAppDispatch } from '../../src/store/hooks';
import { createTask, syncTask } from '../../src/store/taskSlice';
import type { PickedPhoto, TaskInput } from '../../src/types';

export default function CreateTaskScreen() {
  const dispatch = useAppDispatch();
  const { schedule } = useSafeTimeout();

  const submit = async (input: TaskInput, photo: PickedPhoto | null) => {
    const result = await dispatch(createTask(input));
    if (!createTask.fulfilled.match(result)) {
      showAlert('Gagal menyimpan', result.payload ?? 'Coba lagi');
      throw new Error(result.payload ?? 'Gagal menyimpan');
    }

    void dispatch(fetchCategories());
    const problems: string[] = [];
    if (!(await applyReminder(result.payload))) problems.push('Pengingat gagal dijadwalkan.');
    if (photo) {
      try {
        const withPhoto = await api.uploadPhoto(result.payload.id, photo);
        dispatch(syncTask(withPhoto));
      } catch (error) {
        problems.push(`Foto gagal diunggah: ${errorMessage(error)}`);
      }
    }

    schedule(() => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
      if (problems.length) showAlert('Tugas tersimpan dengan catatan', problems.join('\n'));
    }, 360);
  };

  return <TaskForm submitLabel="Simpan Tugas" onSubmit={submit} />;
}
