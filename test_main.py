import pytest
import main


@pytest.fixture
def test_database(tmp_path, monkeypatch):
    # Use a separate temporary database for testing.
    test_db = tmp_path / "test_gotec.db"
    monkeypatch.setattr(main, "DB_FILE", test_db)
    main.initialize_database()
    return test_db


def test_add_task(test_database):
    result = main.add_task(
        title="Test assignment",
        description="Complete the assignment",
        priority="High",
        due="Tomorrow"
    )

    assert result is True

    tasks = main.get_all_tasks()
    assert len(tasks) == 1
    assert tasks[0]["title"] == "Test assignment"
    assert tasks[0]["priority"] == "High"
    assert tasks[0]["status"] == "pending"


def test_duplicate_email_thread(test_database):
    first = main.add_task(
        title="First task",
        thread_id="test-thread-123"
    )

    second = main.add_task(
        title="Duplicate task",
        thread_id="test-thread-123"
    )

    assert first is True
    assert second is False
    assert len(main.get_all_tasks()) == 1


def test_update_task_status(test_database):
    main.add_task(title="Status test")

    task = main.get_all_tasks()[0]
    task_id = task["id"]

    result = main.update_task_status(task_id, "completed")

    assert result is True
    assert main.get_all_tasks()[0]["status"] == "completed"


def test_complete_dismiss_restore_lifecycle(test_database):
    main.add_task(title="Lifecycle test")

    task_id = main.get_all_tasks()[0]["id"]

    assert main.update_task_status(task_id, "completed") is True
    assert main.get_all_tasks()[0]["status"] == "completed"

    assert main.update_task_status(task_id, "dismissed") is True
    assert main.get_all_tasks()[0]["status"] == "dismissed"

    assert main.update_task_status(task_id, "pending") is True
    assert main.get_all_tasks()[0]["status"] == "pending"


def test_invalid_task_id(test_database):
    result = main.update_task_status(999999, "completed")
    assert result is False


def test_chat_history(test_database):
    main.save_chat_message("user", "Hello assistant")

    history = main.get_recent_chat_history()

    assert len(history) == 1
    assert history[0]["role"] == "user"
    assert history[0]["message"] == "Hello assistant"
