from django import forms
from django.utils import timezone

from .models import Leader


class ChangeTenureForm(forms.Form):
    """Admin D8 "Add new tenure" wizard: pick an existing leader or name a new one."""

    leader = forms.ModelChoiceField(
        queryset=Leader.objects.all(),
        required=False,
        help_text="Choose a student who is already on record.",
    )
    new_leader_name = forms.CharField(
        max_length=200,
        required=False,
        help_text="Or type the full name of a student who has never held an office.",
    )
    session_label = forms.CharField(max_length=40, help_text="For example 2026/2027")
    start_date = forms.DateField(
        initial=timezone.localdate,
        widget=forms.DateInput(attrs={"type": "date"}),
        help_text="The current holder's tenure ends the day before this date.",
    )
    philosophy = forms.CharField(widget=forms.Textarea(attrs={"rows": 4}), required=False)

    def clean(self):
        data = super().clean()
        leader, new_name = data.get("leader"), (data.get("new_leader_name") or "").strip()
        if bool(leader) == bool(new_name):
            raise forms.ValidationError("Choose an existing leader or type a new name, not both.")
        return data


class EndTenureForm(forms.Form):
    end_date = forms.DateField(
        initial=timezone.localdate,
        widget=forms.DateInput(attrs={"type": "date"}),
        help_text="The last day of the current tenure. The office will show as vacant after this.",
    )
