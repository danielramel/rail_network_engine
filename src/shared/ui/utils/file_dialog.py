import tkinter as tk
from collections.abc import Callable
from tkinter import messagebox
from typing import Any


def _run_dialog(dialog: Callable[..., str], **options: Any) -> str | None:
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    root.update()
    try:
        filepath = dialog(parent=root, **options)
        return filepath or None
    finally:
        root.destroy()


def open_json_file(title: str) -> str | None:
    from tkinter import filedialog

    return _run_dialog(
        filedialog.askopenfilename,
        defaultextension=".json",
        filetypes=[("JSON files", "*.json"), ("All files", "*.*")],
        title=title,
    )


def save_json_file(title: str) -> str | None:
    from tkinter import filedialog

    return _run_dialog(
        filedialog.asksaveasfilename,
        defaultextension=".json",
        filetypes=[("JSON files", "*.json"), ("All files", "*.*")],
        title=title,
    )


def confirm_unsaved_changes(title: str, message: str) -> bool | None:
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    root.update()
    try:
        return messagebox.askyesnocancel(title, message, parent=root)
    finally:
        root.destroy()


def confirm_action(title: str, message: str) -> bool:
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    root.update()
    try:
        return messagebox.askyesno(title, message, parent=root)
    finally:
        root.destroy()
