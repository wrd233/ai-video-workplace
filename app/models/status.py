ALLOWED_STATUSES = ("未上传", "可用", "有问题", "需重做")


def validate_status(status: str) -> str:
    if status not in ALLOWED_STATUSES:
        allowed = "、".join(ALLOWED_STATUSES)
        raise ValueError(f"片段状态只能是：{allowed}")
    return status
