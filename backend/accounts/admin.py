from django.contrib import admin

from .models import StudentProfile


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ["matric_number", "user", "department", "level", "created_at"]
    list_filter = ["department", "level"]
    search_fields = ["matric_number", "user__first_name", "user__last_name", "user__email"]
